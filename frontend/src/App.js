import React, { useEffect, useState, createContext, useContext } from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation, Link } from "react-router-dom";
import axios from "axios";
import { Loader2, Heart, Sparkles, CheckCircle, User, LogOut, FileText, TrendingUp, Menu } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;
const AUTH_REDIRECT_URL = window.location.origin + "/app";

// Auth Context
const AuthContext = createContext(null);

const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    // Handle session_id from URL fragment
    const hash = window.location.hash;
    if (hash && hash.includes('session_id=')) {
      const sessionId = hash.split('session_id=')[1].split('&')[0];
      processSessionId(sessionId);
    }
  }, [location]);

  const processSessionId = async (sessionId) => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/auth/session`, {
        session_id: sessionId
      }, { withCredentials: true });
      
      if (response.data.success) {
        // Clear hash
        window.location.hash = '';
        // Check auth again
        await checkAuth();
        window.location.href = '/app';
      }
    } catch (error) {
      console.error('Session processing error:', error);
      setLoading(false);
    }
  };

  const checkAuth = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`, {
        withCredentials: true
      });
      setUser(response.data);
    } catch (error) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const login = () => {
    window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(AUTH_REDIRECT_URL)}`;
  };

  const logout = async () => {
    try {
      await axios.post(`${API}/auth/logout`, {}, { withCredentials: true });
      setUser(null);
      window.location.href = '/';
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, checkAuth }}>
      {children}
    </AuthContext.Provider>
  );
};

const useAuth = () => useContext(AuthContext);

// Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-teal-50">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return children;
};

// Landing Page
const LandingPage = () => {
  const { login, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/app');
    }
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-teal-50 to-blue-50">
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-20">
        <div className="text-center mb-16">
          <div className="flex items-center justify-center mb-6">
            <div className="bg-green-600 p-4 rounded-full shadow-lg">
              <Heart className="w-12 h-12 text-white" />
            </div>
          </div>
          <h1 className="text-6xl font-bold text-gray-900 mb-6">
            AI-Powered Ayurvedic
            <span className="block text-green-600 mt-2">Diet Chart Generation</span>
          </h1>
          <p className="text-xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Combine ancient Ayurvedic wisdom with modern AI to generate personalized diet charts 
            that balance your doshas and optimize your health
          </p>
          <button 
            onClick={login}
            className="bg-green-600 hover:bg-green-700 text-white px-8 py-4 rounded-lg text-lg font-semibold shadow-lg transform transition hover:scale-105"
          >
            Get Started with Google <Sparkles className="inline w-5 h-5 ml-2" />
          </button>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          <div className="bg-white p-8 rounded-xl shadow-lg hover:shadow-xl transition">
            <div className="bg-green-100 w-16 h-16 rounded-full flex items-center justify-center mb-4">
              <Sparkles className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="text-xl font-bold mb-2">AI Prakriti Analysis</h3>
            <p className="text-gray-600">Advanced AI analyzes your constitution and provides personalized dosha recommendations</p>
          </div>
          
          <div className="bg-white p-8 rounded-xl shadow-lg hover:shadow-xl transition">
            <div className="bg-blue-100 w-16 h-16 rounded-full flex items-center justify-center mb-4">
              <FileText className="w-8 h-8 text-blue-600" />
            </div>
            <h3 className="text-xl font-bold mb-2">7-Day Meal Plans</h3>
            <p className="text-gray-600">Get detailed meal plans with recipes, timing, and shopping lists tailored to your needs</p>
          </div>
          
          <div className="bg-white p-8 rounded-xl shadow-lg hover:shadow-xl transition">
            <div className="bg-purple-100 w-16 h-16 rounded-full flex items-center justify-center mb-4">
              <TrendingUp className="w-8 h-8 text-purple-600" />
            </div>
            <h3 className="text-xl font-bold mb-2">Progress Tracking</h3>
            <p className="text-gray-600">Monitor your health metrics and see how the diet plan improves your wellbeing</p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Main App Dashboard
const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadPatients();
  }, []);

  const loadPatients = async () => {
    try {
      const response = await axios.get(`${API}/patients`, { withCredentials: true });
      setPatients(response.data);
    } catch (error) {
      console.error('Error loading patients:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-green-600 p-2 rounded-lg">
              <Heart className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Ayurvedic Diet System</h1>
          </div>
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <User className="w-5 h-5 text-gray-600" />
              <span className="text-sm font-medium">{user?.name}</span>
            </div>
            <button 
              onClick={logout}
              className="flex items-center space-x-2 text-gray-600 hover:text-red-600 transition"
            >
              <LogOut className="w-5 h-5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Welcome back, {user?.name}!</h2>
          <p className="text-gray-600">Create patient profiles and generate personalized Ayurvedic diet plans</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <button
            onClick={() => navigate('/app/assessment')}
            className="bg-gradient-to-r from-green-500 to-teal-500 text-white p-8 rounded-xl shadow-lg hover:shadow-xl transition transform hover:scale-105"
          >
            <Sparkles className="w-12 h-12 mb-4" />
            <h3 className="text-2xl font-bold mb-2">New Patient Assessment</h3>
            <p className="text-green-50">Start a comprehensive Prakriti assessment and generate diet plan</p>
          </button>
          
          <button
            onClick={() => navigate('/app/patients')}
            className="bg-white border-2 border-gray-200 p-8 rounded-xl shadow hover:shadow-lg transition hover:border-green-500"
          >
            <FileText className="w-12 h-12 text-gray-700 mb-4" />
            <h3 className="text-2xl font-bold mb-2 text-gray-900">View All Patients</h3>
            <p className="text-gray-600">Access patient profiles and their diet plans</p>
          </button>
        </div>

        {/* Recent Patients */}
        {patients.length > 0 && (
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h3 className="text-xl font-bold mb-4">Recent Patients</h3>
            <div className="space-y-3">
              {patients.slice(0, 5).map(patient => (
                <div 
                  key={patient.id}
                  onClick={() => navigate(`/app/patient/${patient.id}`)}
                  className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 cursor-pointer transition"
                >
                  <div>
                    <h4 className="font-semibold text-gray-900">{patient.name}</h4>
                    <p className="text-sm text-gray-600">{patient.age} years • {patient.gender}</p>
                  </div>
                  {patient.prakriti_results && (
                    <div className="text-sm font-medium text-green-600">
                      {patient.prakriti_results.dominant_dosha}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="flex justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-green-600" />
          </div>
        )}
      </div>
    </div>
  );
};

// Patient Assessment Form (Multi-step)
const AssessmentForm = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    age: '',
    gender: 'Male',
    height: '',
    weight: '',
    health_conditions: [],
    dietary_preferences: [],
    allergies: [],
    lifestyle: {
      sleep_hours: '',
      exercise_frequency: '',
      stress_level: 'Medium',
      work_type: 'Sedentary'
    },
    prakriti_assessment: {
      body_frame: 'Medium',
      skin_type: 'Normal',
      hair_type: 'Normal',
      appetite: 'Moderate',
      digestion: 'Normal',
      energy_pattern: 'Steady',
      mental_nature: 'Balanced',
      sleep_pattern: 'Sound'
    }
  });

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleNestedChange = (parent, field, value) => {
    setFormData(prev => ({
      ...prev,
      [parent]: { ...prev[parent], [field]: value }
    }));
  };

  const handleArrayToggle = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: prev[field].includes(value)
        ? prev[field].filter(v => v !== value)
        : [...prev[field], value]
    }));
  };

  const handleSubmit = async () => {
    setLoading(true);
    try {
      // Create patient
      const patientResponse = await axios.post(`${API}/patients`, formData, { 
        withCredentials: true 
      });
      const patient = patientResponse.data;
      
      // Navigate to analysis
      navigate(`/app/analysis/${patient.id}`, { state: { patient, formData } });
    } catch (error) {
      console.error('Error creating patient:', error);
      alert('Error creating patient profile');
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch(step) {
      case 1:
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">Basic Information</h2>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                placeholder="Enter full name"
              />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Age</label>
                <input
                  type="number"
                  value={formData.age}
                  onChange={(e) => handleInputChange('age', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  placeholder="Age"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Gender</label>
                <select
                  value={formData.gender}
                  onChange={(e) => handleInputChange('gender', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                >
                  <option>Male</option>
                  <option>Female</option>
                  <option>Other</option>
                </select>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Height (cm)</label>
                <input
                  type="number"
                  value={formData.height}
                  onChange={(e) => handleInputChange('height', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  placeholder="Height in cm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Weight (kg)</label>
                <input
                  type="number"
                  value={formData.weight}
                  onChange={(e) => handleInputChange('weight', e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                  placeholder="Weight in kg"
                />
              </div>
            </div>
          </div>
        );
      
      case 2:
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">Health & Preferences</h2>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Health Conditions (Select all that apply)</label>
              <div className="grid md:grid-cols-2 gap-3">
                {['Diabetes', 'Hypertension', 'Thyroid', 'PCOD/PCOS', 'Digestive Issues', 'Obesity', 'None'].map(condition => (
                  <button
                    key={condition}
                    type="button"
                    onClick={() => handleArrayToggle('health_conditions', condition)}
                    className={`p-3 rounded-lg border-2 transition ${
                      formData.health_conditions.includes(condition)
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {condition}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Dietary Preferences</label>
              <div className="grid md:grid-cols-2 gap-3">
                {['Vegetarian', 'Vegan', 'Non-Vegetarian', 'Gluten-Free', 'Dairy-Free', 'No Restrictions'].map(pref => (
                  <button
                    key={pref}
                    type="button"
                    onClick={() => handleArrayToggle('dietary_preferences', pref)}
                    className={`p-3 rounded-lg border-2 transition ${
                      formData.dietary_preferences.includes(pref)
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {pref}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Allergies</label>
              <div className="grid md:grid-cols-2 gap-3">
                {['Nuts', 'Dairy', 'Gluten', 'Soy', 'Shellfish', 'None'].map(allergy => (
                  <button
                    key={allergy}
                    type="button"
                    onClick={() => handleArrayToggle('allergies', allergy)}
                    className={`p-3 rounded-lg border-2 transition ${
                      formData.allergies.includes(allergy)
                        ? 'border-red-500 bg-red-50 text-red-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {allergy}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      
      case 3:
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">Lifestyle Assessment</h2>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Sleep Hours per Night</label>
              <input
                type="number"
                value={formData.lifestyle.sleep_hours}
                onChange={(e) => handleNestedChange('lifestyle', 'sleep_hours', e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                placeholder="Average hours"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Exercise Frequency</label>
              <select
                value={formData.lifestyle.exercise_frequency}
                onChange={(e) => handleNestedChange('lifestyle', 'exercise_frequency', e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
              >
                <option value="">Select frequency</option>
                <option value="Daily">Daily</option>
                <option value="4-5 times/week">4-5 times/week</option>
                <option value="2-3 times/week">2-3 times/week</option>
                <option value="Rarely">Rarely</option>
                <option value="Never">Never</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Stress Level</label>
              <div className="grid grid-cols-3 gap-3">
                {['Low', 'Medium', 'High'].map(level => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => handleNestedChange('lifestyle', 'stress_level', level)}
                    className={`p-3 rounded-lg border-2 transition ${
                      formData.lifestyle.stress_level === level
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Work Type</label>
              <div className="grid grid-cols-2 gap-3">
                {['Sedentary', 'Moderately Active', 'Very Active', 'Physical Labor'].map(type => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleNestedChange('lifestyle', 'work_type', type)}
                    className={`p-3 rounded-lg border-2 transition ${
                      formData.lifestyle.work_type === type
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      
      case 4:
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">Prakriti Assessment</h2>
            <p className="text-gray-600">Answer these questions to determine your Ayurvedic constitution</p>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Body Frame</label>
              <div className="grid grid-cols-3 gap-3">
                {['Thin/Light', 'Medium', 'Large/Heavy'].map(frame => (
                  <button
                    key={frame}
                    type="button"
                    onClick={() => handleNestedChange('prakriti_assessment', 'body_frame', frame)}
                    className={`p-3 rounded-lg border-2 transition ${
                      formData.prakriti_assessment.body_frame === frame
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {frame}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Skin Type</label>
              <div className="grid grid-cols-3 gap-3">
                {['Dry/Rough', 'Normal/Oily', 'Thick/Cool'].map(skin => (
                  <button
                    key={skin}
                    type="button"
                    onClick={() => handleNestedChange('prakriti_assessment', 'skin_type', skin)}
                    className={`p-3 rounded-lg border-2 transition ${
                      formData.prakriti_assessment.skin_type === skin
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {skin}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Appetite</label>
              <div className="grid grid-cols-3 gap-3">
                {['Irregular/Low', 'Strong/Regular', 'Steady/Moderate'].map(appetite => (
                  <button
                    key={appetite}
                    type="button"
                    onClick={() => handleNestedChange('prakriti_assessment', 'appetite', appetite)}
                    className={`p-3 rounded-lg border-2 transition ${
                      formData.prakriti_assessment.appetite === appetite
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {appetite}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Mental Nature</label>
              <div className="grid grid-cols-3 gap-3">
                {['Quick/Anxious', 'Sharp/Focused', 'Calm/Steady'].map(mental => (
                  <button
                    key={mental}
                    type="button"
                    onClick={() => handleNestedChange('prakriti_assessment', 'mental_nature', mental)}
                    className={`p-3 rounded-lg border-2 transition ${
                      formData.prakriti_assessment.mental_nature === mental
                        ? 'border-green-500 bg-green-50 text-green-700'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {mental}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-3xl">
        <div className="bg-white rounded-xl shadow-lg p-8">
          {/* Progress Bar */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-2">
              {[1, 2, 3, 4].map(s => (
                <div key={s} className="flex items-center">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center font-semibold ${
                    step >= s ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-600'
                  }`}>
                    {s}
                  </div>
                  {s < 4 && <div className={`w-full h-1 ${step > s ? 'bg-green-600' : 'bg-gray-200'}`} style={{width: '100px'}} />}
                </div>
              ))}
            </div>
            <div className="flex justify-between text-xs text-gray-600 mt-2">
              <span>Basic Info</span>
              <span>Health</span>
              <span>Lifestyle</span>
              <span>Prakriti</span>
            </div>
          </div>

          {renderStep()}

          {/* Navigation Buttons */}
          <div className="flex justify-between mt-8">
            <button
              onClick={() => step > 1 ? setStep(step - 1) : navigate('/app')}
              className="px-6 py-3 border-2 border-gray-300 rounded-lg font-semibold hover:bg-gray-50 transition"
            >
              {step === 1 ? 'Cancel' : 'Previous'}
            </button>
            
            {step < 4 ? (
              <button
                onClick={() => setStep(step + 1)}
                className="px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition"
              >
                Next
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={loading}
                className="px-6 py-3 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 transition disabled:opacity-50 flex items-center space-x-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>Analyze Constitution</span>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/app" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/app/assessment" element={<ProtectedRoute><AssessmentForm /></ProtectedRoute>} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}

export default App;