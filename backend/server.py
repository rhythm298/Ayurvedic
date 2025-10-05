from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Cookie
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
from emergentintegrations.llm.chat import LlmChat, UserMessage
import asyncio
import aiohttp
from reportlab.lib.pagesizes import letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, PageBreak
from reportlab.lib.units import inch
from reportlab.lib.enums import TA_CENTER, TA_LEFT
import io

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Get LLM key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# ============= Models =============
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserSession(BaseModel):
    user_id: str
    session_token: str
    expires_at: datetime
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PatientProfile(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    name: str
    age: int
    gender: str
    height: Optional[float] = None  # in cm
    weight: Optional[float] = None  # in kg
    health_conditions: List[str] = []
    dietary_preferences: List[str] = []
    allergies: List[str] = []
    lifestyle: Dict[str, Any] = {}
    prakriti_assessment: Dict[str, Any] = {}
    prakriti_results: Optional[Dict[str, Any]] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DietPlan(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_id: str
    user_id: str
    plan_data: Dict[str, Any]
    generated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    pdf_generated: bool = False

class FoodItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    category: str
    ayurvedic_properties: Dict[str, Any]
    nutritional_info: Dict[str, Any]
    seasonal_availability: List[str]

class ProgressRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    patient_id: str
    user_id: str
    date: str
    weight: Optional[float] = None
    energy_level: Optional[int] = None  # 1-10
    digestion_score: Optional[int] = None  # 1-10
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============= Authentication Helpers =============
async def get_current_user(request: Request) -> Optional[User]:
    """Get current user from session token (cookie or header)"""
    session_token = request.cookies.get('session_token')
    
    if not session_token:
        auth_header = request.headers.get('Authorization')
        if auth_header and auth_header.startswith('Bearer '):
            session_token = auth_header.replace('Bearer ', '')
    
    if not session_token:
        return None
    
    # Check if session exists and is valid
    session = await db.user_sessions.find_one({
        "session_token": session_token,
        "expires_at": {"$gt": datetime.now(timezone.utc)}
    })
    
    if not session:
        return None
    
    # Get user
    user_doc = await db.users.find_one({"id": session["user_id"]})
    if not user_doc:
        return None
    
    return User(**user_doc)

async def require_auth(request: Request) -> User:
    """Require authentication, raise 401 if not authenticated"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

# ============= Auth Endpoints =============
@api_router.post("/auth/session")
async def create_session(session_data: Dict[str, str], response: Response):
    """Process session_id from Emergent Auth and create backend session"""
    session_id = session_data.get('session_id')
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    try:
        # Call Emergent Auth API to get user data
        async with aiohttp.ClientSession() as session:
            async with session.get(
                'https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data',
                headers={'X-Session-ID': session_id}
            ) as resp:
                if resp.status != 200:
                    raise HTTPException(status_code=401, detail="Invalid session_id")
                
                user_data = await resp.json()
        
        # Check if user exists
        existing_user = await db.users.find_one({"email": user_data['email']})
        
        if not existing_user:
            # Create new user
            user = User(
                id=str(uuid.uuid4()),
                email=user_data['email'],
                name=user_data['name'],
                picture=user_data.get('picture')
            )
            await db.users.insert_one(user.dict())
            user_id = user.id
        else:
            user_id = existing_user['id']
        
        # Create session
        session_token = user_data['session_token']
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        
        user_session = UserSession(
            user_id=user_id,
            session_token=session_token,
            expires_at=expires_at
        )
        await db.user_sessions.insert_one(user_session.dict())
        
        # Set cookie
        response.set_cookie(
            key="session_token",
            value=session_token,
            httponly=True,
            secure=True,
            samesite="none",
            path="/",
            max_age=7*24*60*60
        )
        
        return {"success": True, "user_id": user_id}
    
    except Exception as e:
        logging.error(f"Session creation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/auth/me")
async def get_me(request: Request):
    """Get current user info"""
    user = await require_auth(request)
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout user"""
    session_token = request.cookies.get('session_token')
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
        response.delete_cookie("session_token", path="/")
    return {"success": True}

# ============= Patient Endpoints =============
@api_router.post("/patients")
async def create_patient(profile: Dict[str, Any], request: Request):
    """Create patient profile"""
    user = await require_auth(request)
    
    patient = PatientProfile(
        user_id=user.id,
        name=profile['name'],
        age=profile['age'],
        gender=profile['gender'],
        height=profile.get('height'),
        weight=profile.get('weight'),
        health_conditions=profile.get('health_conditions', []),
        dietary_preferences=profile.get('dietary_preferences', []),
        allergies=profile.get('allergies', []),
        lifestyle=profile.get('lifestyle', {}),
        prakriti_assessment=profile.get('prakriti_assessment', {})
    )
    
    await db.patients.insert_one(patient.dict())
    return patient

@api_router.get("/patients")
async def get_patients(request: Request):
    """Get all patient profiles for current user"""
    user = await require_auth(request)
    
    patients = await db.patients.find({"user_id": user.id}).to_list(100)
    return [PatientProfile(**p) for p in patients]

@api_router.get("/patients/{patient_id}")
async def get_patient(patient_id: str, request: Request):
    """Get specific patient profile"""
    user = await require_auth(request)
    
    patient = await db.patients.find_one({"id": patient_id, "user_id": user.id})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    return PatientProfile(**patient)

# ============= AI Analysis Endpoints =============
@api_router.post("/analyze-prakriti")
async def analyze_prakriti(data: Dict[str, Any], request: Request):
    """Analyze prakriti using Gemini AI"""
    user = await require_auth(request)
    
    try:
        # Initialize Gemini chat
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"prakriti-{uuid.uuid4()}",
            system_message="""You are an expert Ayurvedic practitioner specializing in Prakriti (constitution) analysis. 
            Analyze the patient's assessment responses and provide a detailed prakriti analysis.
            Return a JSON object with:
            - vata_score (0-100)
            - pitta_score (0-100)
            - kapha_score (0-100)
            - dominant_dosha (string)
            - secondary_dosha (string or null)
            - constitution_type (string: e.g., "Vata-Pitta", "Pure Kapha")
            - characteristics (list of strings)
            - recommendations (list of strings)"""
        ).with_model("gemini", "gemini-2.0-flash")
        
        # Prepare assessment summary
        assessment_text = f"""
Patient Assessment:
Name: {data.get('name')}
Age: {data.get('age')}
Gender: {data.get('gender')}
Height: {data.get('height')} cm
Weight: {data.get('weight')} kg

Health Conditions: {', '.join(data.get('health_conditions', []))}
Dietary Preferences: {', '.join(data.get('dietary_preferences', []))}
Allergies: {', '.join(data.get('allergies', []))}

Lifestyle:
{data.get('lifestyle', {})}

Prakriti Assessment Responses:
{data.get('prakriti_assessment', {})}

Analyze this patient's prakriti and provide detailed scores and recommendations in JSON format.
"""
        
        message = UserMessage(text=assessment_text)
        response = await chat.send_message(message)
        
        # Parse AI response (it should return JSON)
        import json
        try:
            # Extract JSON from response
            response_text = response.strip()
            if '```json' in response_text:
                response_text = response_text.split('```json')[1].split('```')[0]
            elif '```' in response_text:
                response_text = response_text.split('```')[1].split('```')[0]
            
            prakriti_results = json.loads(response_text)
        except:
            # Fallback if JSON parsing fails
            prakriti_results = {
                "vata_score": 33,
                "pitta_score": 33,
                "kapha_score": 34,
                "dominant_dosha": "Balanced",
                "secondary_dosha": None,
                "constitution_type": "Balanced Tridosha",
                "characteristics": ["Balanced constitution", "Good adaptability"],
                "recommendations": ["Maintain seasonal routine", "Balanced diet"]
            }
        
        # Update patient with results
        if data.get('patient_id'):
            await db.patients.update_one(
                {"id": data['patient_id'], "user_id": user.id},
                {"$set": {"prakriti_results": prakriti_results}}
            )
        
        return prakriti_results
    
    except Exception as e:
        logging.error(f"Prakriti analysis error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ============= Diet Plan Generation =============
@api_router.post("/generate-diet-plan")
async def generate_diet_plan(data: Dict[str, Any], request: Request):
    """Generate personalized 7-day diet plan using Gemini AI"""
    user = await require_auth(request)
    patient_id = data.get('patient_id')
    
    if not patient_id:
        raise HTTPException(status_code=400, detail="patient_id required")
    
    # Get patient profile
    patient = await db.patients.find_one({"id": patient_id, "user_id": user.id})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    try:
        # Initialize Gemini chat
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"diet-plan-{uuid.uuid4()}",
            system_message="""You are an expert Ayurvedic dietitian. Generate personalized 7-day meal plans based on patient's prakriti and health conditions.
            For each day, provide:
            - 5-6 meals (Early Morning, Breakfast, Mid-Morning, Lunch, Evening Snack, Dinner)
            - Specific food items with quantities
            - Cooking methods
            - Best time to eat
            - Benefits for their dosha type
            
            Return a detailed JSON structure with day-by-day meal plans."""
        ).with_model("gemini", "gemini-2.0-flash")
        
        # Create detailed prompt
        prakriti_results = patient.get('prakriti_results', {})
        prompt = f"""
Generate a comprehensive 7-day Ayurvedic diet plan for:

Patient Profile:
- Name: {patient['name']}
- Age: {patient['age']}
- Gender: {patient['gender']}
- Weight: {patient.get('weight', 'N/A')} kg
- Height: {patient.get('height', 'N/A')} cm

Prakriti Analysis:
- Dominant Dosha: {prakriti_results.get('dominant_dosha', 'Not analyzed')}
- Constitution: {prakriti_results.get('constitution_type', 'Not analyzed')}
- Vata: {prakriti_results.get('vata_score', 0)}%
- Pitta: {prakriti_results.get('pitta_score', 0)}%
- Kapha: {prakriti_results.get('kapha_score', 0)}%

Health Conditions: {', '.join(patient.get('health_conditions', ['None']))}
Dietary Preferences: {', '.join(patient.get('dietary_preferences', ['None']))}
Allergies: {', '.join(patient.get('allergies', ['None']))}

Generate a 7-day meal plan in JSON format with this structure:
{{
  "plan_summary": "Brief overview",
  "daily_guidelines": ["guideline1", "guideline2"],
  "days": [
    {{
      "day": 1,
      "day_name": "Monday",
      "meals": [
        {{
          "meal_type": "Early Morning",
          "time": "6:00 AM",
          "items": [
            {{
              "name": "Food item",
              "quantity": "Amount",
              "preparation": "How to prepare",
              "benefits": "Why this is good"
            }}
          ]
        }}
      ]
    }}
  ],
  "shopping_list": ["item1", "item2"],
  "general_tips": ["tip1", "tip2"]
}}

Make it practical, detailed, and specifically tailored to their dosha type.
"""
        
        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        
        # Parse AI response
        import json
        try:
            response_text = response.strip()
            if '```json' in response_text:
                response_text = response_text.split('```json')[1].split('```')[0]
            elif '```' in response_text:
                response_text = response_text.split('```')[1].split('```')[0]
            
            plan_data = json.loads(response_text)
        except Exception as e:
            logging.error(f"JSON parsing error: {e}")
            # Fallback basic plan
            plan_data = {
                "plan_summary": "7-day balanced Ayurvedic diet plan",
                "daily_guidelines": ["Eat warm, cooked foods", "Drink warm water throughout the day"],
                "days": [],
                "shopping_list": ["Fresh vegetables", "Whole grains", "Spices"],
                "general_tips": ["Follow regular meal times", "Avoid cold drinks"]
            }
        
        # Save diet plan
        diet_plan = DietPlan(
            patient_id=patient_id,
            user_id=user.id,
            plan_data=plan_data
        )
        
        await db.diet_plans.insert_one(diet_plan.dict())
        
        return {
            "diet_plan_id": diet_plan.id,
            "plan_data": plan_data
        }
    
    except Exception as e:
        logging.error(f"Diet plan generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ============= PDF Generation =============
@api_router.get("/diet-plans/{plan_id}/pdf")
async def generate_pdf(plan_id: str, request: Request):
    """Generate PDF for diet plan"""
    user = await require_auth(request)
    
    # Get diet plan
    plan = await db.diet_plans.find_one({"id": plan_id, "user_id": user.id})
    if not plan:
        raise HTTPException(status_code=404, detail="Diet plan not found")
    
    # Get patient
    patient = await db.patients.find_one({"id": plan['patient_id']})
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    
    try:
        # Create PDF in memory
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter)
        story = []
        styles = getSampleStyleSheet()
        
        # Custom styles
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=24,
            textColor=colors.HexColor('#2c5530'),
            spaceAfter=30,
            alignment=TA_CENTER
        )
        
        heading_style = ParagraphStyle(
            'CustomHeading',
            parent=styles['Heading2'],
            fontSize=16,
            textColor=colors.HexColor('#2c5530'),
            spaceAfter=12
        )
        
        # Title
        story.append(Paragraph("Personalized Ayurvedic Diet Plan", title_style))
        story.append(Spacer(1, 0.2*inch))
        
        # Patient info
        patient_info = [
            ['Patient Name:', patient['name']],
            ['Age:', str(patient['age'])],
            ['Gender:', patient['gender']],
        ]
        
        if patient.get('prakriti_results'):
            prakriti = patient['prakriti_results']
            patient_info.extend([
                ['Constitution:', prakriti.get('constitution_type', 'N/A')],
                ['Dominant Dosha:', prakriti.get('dominant_dosha', 'N/A')]
            ])
        
        patient_table = Table(patient_info, colWidths=[2*inch, 4*inch])
        patient_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (0, -1), colors.HexColor('#e8f5e9')),
            ('TEXTCOLOR', (0, 0), (-1, -1), colors.black),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
            ('FONTSIZE', (0, 0), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 12),
            ('GRID', (0, 0), (-1, -1), 1, colors.grey)
        ]))
        story.append(patient_table)
        story.append(Spacer(1, 0.3*inch))
        
        # Plan summary
        plan_data = plan['plan_data']
        if plan_data.get('plan_summary'):
            story.append(Paragraph("Plan Overview", heading_style))
            story.append(Paragraph(plan_data['plan_summary'], styles['Normal']))
            story.append(Spacer(1, 0.2*inch))
        
        # Daily guidelines
        if plan_data.get('daily_guidelines'):
            story.append(Paragraph("Daily Guidelines", heading_style))
            for guideline in plan_data['daily_guidelines']:
                story.append(Paragraph(f"• {guideline}", styles['Normal']))
            story.append(Spacer(1, 0.2*inch))
        
        # Days
        for day_data in plan_data.get('days', [])[:7]:  # Limit to 7 days
            story.append(PageBreak())
            story.append(Paragraph(f"Day {day_data['day']}: {day_data.get('day_name', '')}", title_style))
            story.append(Spacer(1, 0.2*inch))
            
            for meal in day_data.get('meals', []):
                # Meal heading
                meal_heading = f"{meal['meal_type']} ({meal.get('time', '')})"
                story.append(Paragraph(meal_heading, heading_style))
                
                # Meal items
                meal_data = []
                for item in meal.get('items', []):
                    meal_data.append([
                        item.get('name', ''),
                        item.get('quantity', ''),
                        item.get('preparation', '')[:50] + '...' if len(item.get('preparation', '')) > 50 else item.get('preparation', '')
                    ])
                
                if meal_data:
                    meal_table = Table(meal_data, colWidths=[2*inch, 1.5*inch, 2.5*inch])
                    meal_table.setStyle(TableStyle([
                        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f1f8e9')),
                        ('TEXTCOLOR', (0, 0), (-1, -1), colors.black),
                        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
                        ('FONTSIZE', (0, 0), (-1, -1), 9),
                        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
                        ('GRID', (0, 0), (-1, -1), 0.5, colors.grey)
                    ]))
                    story.append(meal_table)
                
                story.append(Spacer(1, 0.15*inch))
        
        # Shopping list
        if plan_data.get('shopping_list'):
            story.append(PageBreak())
            story.append(Paragraph("Shopping List", title_style))
            story.append(Spacer(1, 0.2*inch))
            
            for i, item in enumerate(plan_data['shopping_list'][:30], 1):  # Limit to 30 items
                story.append(Paragraph(f"{i}. {item}", styles['Normal']))
        
        # Build PDF
        doc.build(story)
        buffer.seek(0)
        
        # Update plan as PDF generated
        await db.diet_plans.update_one(
            {"id": plan_id},
            {"$set": {"pdf_generated": True}}
        )
        
        # Return PDF file
        return Response(
            content=buffer.getvalue(),
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=diet_plan_{patient['name'].replace(' ', '_')}.pdf"
            }
        )
    
    except Exception as e:
        logging.error(f"PDF generation error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# ============= Diet Plans =============
@api_router.get("/diet-plans")
async def get_diet_plans(request: Request):
    """Get all diet plans for current user"""
    user = await require_auth(request)
    
    plans = await db.diet_plans.find({"user_id": user.id}).sort("generated_at", -1).to_list(100)
    return [DietPlan(**p) for p in plans]

@api_router.get("/diet-plans/{plan_id}")
async def get_diet_plan(plan_id: str, request: Request):
    """Get specific diet plan"""
    user = await require_auth(request)
    
    plan = await db.diet_plans.find_one({"id": plan_id, "user_id": user.id})
    if not plan:
        raise HTTPException(status_code=404, detail="Diet plan not found")
    
    return DietPlan(**plan)

# ============= Progress Tracking =============
@api_router.post("/progress")
async def add_progress(record: Dict[str, Any], request: Request):
    """Add progress record"""
    user = await require_auth(request)
    
    progress = ProgressRecord(
        patient_id=record['patient_id'],
        user_id=user.id,
        date=record['date'],
        weight=record.get('weight'),
        energy_level=record.get('energy_level'),
        digestion_score=record.get('digestion_score'),
        notes=record.get('notes')
    )
    
    await db.progress_records.insert_one(progress.dict())
    return progress

@api_router.get("/progress/{patient_id}")
async def get_progress(patient_id: str, request: Request):
    """Get progress records for patient"""
    user = await require_auth(request)
    
    records = await db.progress_records.find({
        "patient_id": patient_id,
        "user_id": user.id
    }).sort("date", -1).to_list(100)
    
    return [ProgressRecord(**r) for r in records]

# ============= Food Database =============
@api_router.get("/foods")
async def get_foods(category: Optional[str] = None):
    """Get food items"""
    query = {}
    if category:
        query["category"] = category
    
    foods = await db.foods.find(query).to_list(500)
    return [FoodItem(**f) for f in foods]

# Include the router
app.include_router(api_router)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

@app.on_event("startup")
async def startup_populate_food_db():
    """Populate food database with sample Ayurvedic foods"""
    count = await db.foods.count_documents({})
    if count == 0:
        logger.info("Populating food database...")
        sample_foods = [
            {
                "id": str(uuid.uuid4()),
                "name": "Basmati Rice",
                "category": "Grains",
                "ayurvedic_properties": {
                    "taste": "Sweet",
                    "effect": "Cooling",
                    "vata": "Balancing",
                    "pitta": "Balancing",
                    "kapha": "May increase"
                },
                "nutritional_info": {
                    "calories": 130,
                    "protein": 2.7,
                    "carbs": 28,
                    "fiber": 0.4
                },
                "seasonal_availability": ["All seasons"]
            },
            {
                "id": str(uuid.uuid4()),
                "name": "Moong Dal",
                "category": "Legumes",
                "ayurvedic_properties": {
                    "taste": "Sweet",
                    "effect": "Cooling",
                    "vata": "Balancing",
                    "pitta": "Balancing",
                    "kapha": "Balancing"
                },
                "nutritional_info": {
                    "calories": 105,
                    "protein": 7,
                    "carbs": 19,
                    "fiber": 5
                },
                "seasonal_availability": ["All seasons"]
            },
            # Add more sample foods...
        ]
        await db.foods.insert_many(sample_foods)
        logger.info(f"Added {len(sample_foods)} sample foods")
