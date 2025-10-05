#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Ayurvedic Diet Chart Generation System
Tests all backend endpoints with authentication and real AI integration
"""

import requests
import json
import time
import uuid
from datetime import datetime

# Configuration
BASE_URL = "https://ayur-meals.preview.emergentagent.com/api"
SESSION_TOKEN = "test_session_1759656262690"
USER_ID = "test-user-1759656262690"

# Headers for authenticated requests
AUTH_HEADERS = {
    "Authorization": f"Bearer {SESSION_TOKEN}",
    "Content-Type": "application/json"
}

class BackendTester:
    def __init__(self):
        self.results = {}
        self.patient_id = None
        self.diet_plan_id = None
        
    def log_result(self, test_name, success, details, response_data=None):
        """Log test result"""
        self.results[test_name] = {
            "success": success,
            "details": details,
            "response_data": response_data,
            "timestamp": datetime.now().isoformat()
        }
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {details}")
        if response_data and not success:
            print(f"   Response: {response_data}")
    
    def test_auth_me(self):
        """Test 1: Authentication - GET /api/auth/me"""
        print("\n=== Testing Authentication Flow ===")
        try:
            response = requests.get(f"{BASE_URL}/auth/me", headers=AUTH_HEADERS, timeout=30)
            
            if response.status_code == 200:
                user_data = response.json()
                if user_data.get('id') == USER_ID:
                    self.log_result("Authentication", True, "User authenticated successfully", user_data)
                    return True
                else:
                    self.log_result("Authentication", False, f"User ID mismatch: expected {USER_ID}, got {user_data.get('id')}", user_data)
                    return False
            else:
                self.log_result("Authentication", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
                
        except Exception as e:
            self.log_result("Authentication", False, f"Request failed: {str(e)}")
            return False
    
    def test_patient_management(self):
        """Test 2: Patient Profile Management"""
        print("\n=== Testing Patient Profile Management ===")
        
        # Test POST /api/patients
        patient_data = {
            "name": "Arjun Sharma",
            "age": 32,
            "gender": "Male",
            "height": 175.0,
            "weight": 70.0,
            "health_conditions": ["Mild hypertension", "Occasional acidity"],
            "dietary_preferences": ["Vegetarian", "Low salt"],
            "allergies": ["Nuts"],
            "lifestyle": {
                "sleep_hours": 7,
                "exercise_frequency": "3 times a week",
                "stress_level": "Medium",
                "work_type": "Desk job"
            },
            "prakriti_assessment": {
                "body_frame": "Medium",
                "skin_type": "Normal",
                "hair_type": "Thick",
                "appetite": "Regular",
                "digestion": "Good",
                "sleep_pattern": "Sound",
                "energy_level": "Steady"
            }
        }
        
        try:
            # Create patient
            response = requests.post(f"{BASE_URL}/patients", 
                                   headers=AUTH_HEADERS, 
                                   json=patient_data, 
                                   timeout=30)
            
            if response.status_code == 200:
                patient = response.json()
                self.patient_id = patient.get('id')
                self.log_result("Create Patient", True, f"Patient created with ID: {self.patient_id}", patient)
            else:
                self.log_result("Create Patient", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
            
            # Test GET /api/patients
            response = requests.get(f"{BASE_URL}/patients", headers=AUTH_HEADERS, timeout=30)
            
            if response.status_code == 200:
                patients = response.json()
                if isinstance(patients, list) and len(patients) > 0:
                    self.log_result("Get Patients", True, f"Retrieved {len(patients)} patients", len(patients))
                else:
                    self.log_result("Get Patients", False, "No patients returned", patients)
                    return False
            else:
                self.log_result("Get Patients", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
            
            # Test GET /api/patients/{id}
            if self.patient_id:
                response = requests.get(f"{BASE_URL}/patients/{self.patient_id}", 
                                      headers=AUTH_HEADERS, timeout=30)
                
                if response.status_code == 200:
                    patient = response.json()
                    self.log_result("Get Patient by ID", True, f"Retrieved patient: {patient.get('name')}", patient.get('name'))
                    return True
                else:
                    self.log_result("Get Patient by ID", False, f"HTTP {response.status_code}: {response.text}", response.text)
                    return False
            
        except Exception as e:
            self.log_result("Patient Management", False, f"Request failed: {str(e)}")
            return False
    
    def test_prakriti_analysis(self):
        """Test 3: AI Prakriti Analysis using Gemini"""
        print("\n=== Testing AI Prakriti Analysis ===")
        
        if not self.patient_id:
            self.log_result("Prakriti Analysis", False, "No patient ID available for testing")
            return False
        
        analysis_data = {
            "patient_id": self.patient_id,
            "name": "Arjun Sharma",
            "age": 32,
            "gender": "Male",
            "height": 175.0,
            "weight": 70.0,
            "health_conditions": ["Mild hypertension", "Occasional acidity"],
            "dietary_preferences": ["Vegetarian", "Low salt"],
            "allergies": ["Nuts"],
            "lifestyle": {
                "sleep_hours": 7,
                "exercise_frequency": "3 times a week",
                "stress_level": "Medium",
                "work_type": "Desk job"
            },
            "prakriti_assessment": {
                "body_frame": "Medium build, well-proportioned",
                "skin_type": "Normal to slightly oily, warm to touch",
                "hair_type": "Thick, slightly wavy, premature graying",
                "appetite": "Strong and regular, gets irritable when hungry",
                "digestion": "Good but sensitive to spicy foods",
                "sleep_pattern": "Sound sleep but light sleeper",
                "energy_level": "Steady throughout day, peak in morning",
                "temperament": "Focused, organized, sometimes impatient",
                "physical_activity": "Enjoys competitive sports",
                "weather_preference": "Prefers cool weather, dislikes heat"
            }
        }
        
        try:
            response = requests.post(f"{BASE_URL}/analyze-prakriti", 
                                   headers=AUTH_HEADERS, 
                                   json=analysis_data, 
                                   timeout=60)  # Longer timeout for AI processing
            
            if response.status_code == 200:
                results = response.json()
                
                # Validate AI response structure
                required_fields = ['vata_score', 'pitta_score', 'kapha_score', 'dominant_dosha', 'constitution_type']
                missing_fields = [field for field in required_fields if field not in results]
                
                if missing_fields:
                    self.log_result("Prakriti Analysis", False, f"Missing required fields: {missing_fields}", results)
                    return False
                
                # Check if scores are realistic (not fallback values)
                total_score = results.get('vata_score', 0) + results.get('pitta_score', 0) + results.get('kapha_score', 0)
                if total_score == 100 and results.get('vata_score') == 33 and results.get('pitta_score') == 33:
                    self.log_result("Prakriti Analysis", False, "Received fallback response, AI integration may not be working", results)
                    return False
                
                self.log_result("Prakriti Analysis", True, 
                              f"AI analysis complete - Dominant: {results.get('dominant_dosha')}, Constitution: {results.get('constitution_type')}", 
                              results)
                return True
            else:
                self.log_result("Prakriti Analysis", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
                
        except Exception as e:
            self.log_result("Prakriti Analysis", False, f"Request failed: {str(e)}")
            return False
    
    def test_diet_plan_generation(self):
        """Test 4: AI Diet Plan Generation"""
        print("\n=== Testing AI Diet Plan Generation ===")
        
        if not self.patient_id:
            self.log_result("Diet Plan Generation", False, "No patient ID available for testing")
            return False
        
        try:
            response = requests.post(f"{BASE_URL}/generate-diet-plan", 
                                   headers=AUTH_HEADERS, 
                                   json={"patient_id": self.patient_id}, 
                                   timeout=90)  # Longer timeout for AI processing
            
            if response.status_code == 200:
                result = response.json()
                self.diet_plan_id = result.get('diet_plan_id')
                plan_data = result.get('plan_data', {})
                
                # Validate plan structure
                if not plan_data.get('days'):
                    self.log_result("Diet Plan Generation", False, "No daily meal plans generated", result)
                    return False
                
                # Check if it's a real AI response (not fallback)
                if len(plan_data.get('days', [])) == 0 and plan_data.get('plan_summary') == "7-day balanced Ayurvedic diet plan":
                    self.log_result("Diet Plan Generation", False, "Received fallback response, AI integration may not be working", result)
                    return False
                
                days_count = len(plan_data.get('days', []))
                self.log_result("Diet Plan Generation", True, 
                              f"7-day diet plan generated with {days_count} days, Plan ID: {self.diet_plan_id}", 
                              {"days_count": days_count, "plan_id": self.diet_plan_id})
                return True
            else:
                self.log_result("Diet Plan Generation", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
                
        except Exception as e:
            self.log_result("Diet Plan Generation", False, f"Request failed: {str(e)}")
            return False
    
    def test_pdf_generation(self):
        """Test 5: PDF Generation"""
        print("\n=== Testing PDF Generation ===")
        
        if not self.diet_plan_id:
            self.log_result("PDF Generation", False, "No diet plan ID available for testing")
            return False
        
        try:
            response = requests.get(f"{BASE_URL}/diet-plans/{self.diet_plan_id}/pdf", 
                                  headers=AUTH_HEADERS, 
                                  timeout=60)
            
            if response.status_code == 200:
                # Check if response is actually a PDF
                content_type = response.headers.get('content-type', '')
                if 'application/pdf' in content_type:
                    pdf_size = len(response.content)
                    self.log_result("PDF Generation", True, f"PDF generated successfully, size: {pdf_size} bytes", {"size": pdf_size})
                    return True
                else:
                    self.log_result("PDF Generation", False, f"Response is not a PDF, content-type: {content_type}", content_type)
                    return False
            else:
                self.log_result("PDF Generation", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
                
        except Exception as e:
            self.log_result("PDF Generation", False, f"Request failed: {str(e)}")
            return False
    
    def test_diet_plan_retrieval(self):
        """Test 6: Diet Plan Retrieval"""
        print("\n=== Testing Diet Plan Retrieval ===")
        
        try:
            # Test GET /api/diet-plans
            response = requests.get(f"{BASE_URL}/diet-plans", headers=AUTH_HEADERS, timeout=30)
            
            if response.status_code == 200:
                plans = response.json()
                if isinstance(plans, list):
                    self.log_result("Get Diet Plans", True, f"Retrieved {len(plans)} diet plans", len(plans))
                else:
                    self.log_result("Get Diet Plans", False, "Response is not a list", plans)
                    return False
            else:
                self.log_result("Get Diet Plans", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
            
            # Test GET /api/diet-plans/{id}
            if self.diet_plan_id:
                response = requests.get(f"{BASE_URL}/diet-plans/{self.diet_plan_id}", 
                                      headers=AUTH_HEADERS, timeout=30)
                
                if response.status_code == 200:
                    plan = response.json()
                    self.log_result("Get Diet Plan by ID", True, f"Retrieved diet plan: {plan.get('id')}", plan.get('id'))
                    return True
                else:
                    self.log_result("Get Diet Plan by ID", False, f"HTTP {response.status_code}: {response.text}", response.text)
                    return False
            else:
                self.log_result("Get Diet Plan by ID", True, "Skipped - no diet plan ID available")
                return True
                
        except Exception as e:
            self.log_result("Diet Plan Retrieval", False, f"Request failed: {str(e)}")
            return False
    
    def test_progress_tracking(self):
        """Test 7: Progress Tracking"""
        print("\n=== Testing Progress Tracking ===")
        
        if not self.patient_id:
            self.log_result("Progress Tracking", False, "No patient ID available for testing")
            return False
        
        progress_data = {
            "patient_id": self.patient_id,
            "date": "2024-01-15",
            "weight": 69.5,
            "energy_level": 8,
            "digestion_score": 7,
            "notes": "Feeling more energetic after following the diet plan for a week"
        }
        
        try:
            # Test POST /api/progress
            response = requests.post(f"{BASE_URL}/progress", 
                                   headers=AUTH_HEADERS, 
                                   json=progress_data, 
                                   timeout=30)
            
            if response.status_code == 200:
                progress = response.json()
                self.log_result("Add Progress", True, f"Progress record added: {progress.get('id')}", progress.get('id'))
            else:
                self.log_result("Add Progress", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
            
            # Test GET /api/progress/{patient_id}
            response = requests.get(f"{BASE_URL}/progress/{self.patient_id}", 
                                  headers=AUTH_HEADERS, timeout=30)
            
            if response.status_code == 200:
                records = response.json()
                if isinstance(records, list):
                    self.log_result("Get Progress", True, f"Retrieved {len(records)} progress records", len(records))
                    return True
                else:
                    self.log_result("Get Progress", False, "Response is not a list", records)
                    return False
            else:
                self.log_result("Get Progress", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
                
        except Exception as e:
            self.log_result("Progress Tracking", False, f"Request failed: {str(e)}")
            return False
    
    def test_food_database(self):
        """Test 8: Food Database"""
        print("\n=== Testing Food Database ===")
        
        try:
            # Test GET /api/foods
            response = requests.get(f"{BASE_URL}/foods", timeout=30)
            
            if response.status_code == 200:
                foods = response.json()
                if isinstance(foods, list) and len(foods) > 0:
                    self.log_result("Food Database", True, f"Retrieved {len(foods)} food items", len(foods))
                    
                    # Test with category filter
                    response = requests.get(f"{BASE_URL}/foods?category=Grains", timeout=30)
                    if response.status_code == 200:
                        grains = response.json()
                        self.log_result("Food Database Filter", True, f"Retrieved {len(grains)} grain items", len(grains))
                        return True
                    else:
                        self.log_result("Food Database Filter", False, f"HTTP {response.status_code}: {response.text}", response.text)
                        return False
                else:
                    self.log_result("Food Database", False, "No food items returned", foods)
                    return False
            else:
                self.log_result("Food Database", False, f"HTTP {response.status_code}: {response.text}", response.text)
                return False
                
        except Exception as e:
            self.log_result("Food Database", False, f"Request failed: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all backend tests in priority order"""
        print("🧪 Starting Comprehensive Backend API Testing")
        print(f"Backend URL: {BASE_URL}")
        print(f"Session Token: {SESSION_TOKEN}")
        print("=" * 60)
        
        test_methods = [
            self.test_auth_me,
            self.test_patient_management,
            self.test_prakriti_analysis,
            self.test_diet_plan_generation,
            self.test_pdf_generation,
            self.test_diet_plan_retrieval,
            self.test_progress_tracking,
            self.test_food_database
        ]
        
        passed = 0
        failed = 0
        
        for test_method in test_methods:
            try:
                if test_method():
                    passed += 1
                else:
                    failed += 1
            except Exception as e:
                print(f"❌ CRITICAL ERROR in {test_method.__name__}: {str(e)}")
                failed += 1
            
            time.sleep(1)  # Brief pause between tests
        
        print("\n" + "=" * 60)
        print(f"🏁 Testing Complete: {passed} passed, {failed} failed")
        
        return self.results

if __name__ == "__main__":
    tester = BackendTester()
    results = tester.run_all_tests()
    
    # Save results to file
    with open('/app/backend_test_results.json', 'w') as f:
        json.dump(results, f, indent=2)
    
    print(f"\n📊 Detailed results saved to: /app/backend_test_results.json")