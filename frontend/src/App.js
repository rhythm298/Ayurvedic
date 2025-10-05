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

// AI Analysis Page
const AnalysisPage = () => {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(true);
  const [results, setResults] = useState(null);
  const [patient, setPatient] = useState(state?.patient);

  useEffect(() => {
    if (!patient) {
      navigate('/app');
      return;
    }
    analyzePrakriti();
  }, []);

  const analyzePrakriti = async () => {
    try {
      await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate processing
      
      const response = await axios.post(`${API}/analyze-prakriti`, {
        ...state.formData,
        patient_id: patient.id
      }, { withCredentials: true });
      
      setResults(response.data);
      setAnalyzing(false);
    } catch (error) {
      console.error('Analysis error:', error);
      alert('Error analyzing prakriti');
      setAnalyzing(false);
    } finally {
      setLoading(false);
    }
  };

  const generateDietPlan = async () => {
    setLoading(true);
    try {
      const response = await axios.post(`${API}/generate-diet-plan`, {
        patient_id: patient.id
      }, { withCredentials: true });
      
      navigate(`/app/diet-plan/${response.data.diet_plan_id}`);
    } catch (error) {
      console.error('Diet plan generation error:', error);
      alert('Error generating diet plan');
      setLoading(false);
    }
  };

  if (analyzing) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-teal-50 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-green-600 rounded-full mb-6 animate-pulse">
            <Sparkles className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-3xl font-bold text-gray-900 mb-2">Analyzing Your Constitution...</h2>
          <p className="text-gray-600">AI is processing your Prakriti assessment</p>
          <Loader2 className="w-8 h-8 animate-spin text-green-600 mx-auto mt-6" />
        </div>
      </div>
    );
  }

  if (!results) return null;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-5xl">
        <div className="bg-white rounded-xl shadow-lg p-8 mb-6">
          <div className="text-center mb-8">
            <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
            <h1 className="text-4xl font-bold text-gray-900 mb-2">Prakriti Analysis Complete</h1>
            <p className="text-gray-600">Here's your personalized Ayurvedic constitution analysis</p>
          </div>

          {/* Dosha Scores */}
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <div className="bg-purple-50 p-6 rounded-xl border-2 border-purple-200">
              <h3 className="text-lg font-bold text-purple-900 mb-2">Vata</h3>
              <div className="text-4xl font-bold text-purple-600 mb-2">{results.vata_score}%</div>
              <div className="w-full bg-purple-200 h-2 rounded-full overflow-hidden">
                <div className="bg-purple-600 h-full" style={{width: `${results.vata_score}%`}} />
              </div>
            </div>
            
            <div className="bg-red-50 p-6 rounded-xl border-2 border-red-200">
              <h3 className="text-lg font-bold text-red-900 mb-2">Pitta</h3>
              <div className="text-4xl font-bold text-red-600 mb-2">{results.pitta_score}%</div>
              <div className="w-full bg-red-200 h-2 rounded-full overflow-hidden">
                <div className="bg-red-600 h-full" style={{width: `${results.pitta_score}%`}} />
              </div>
            </div>
            
            <div className="bg-green-50 p-6 rounded-xl border-2 border-green-200">
              <h3 className="text-lg font-bold text-green-900 mb-2">Kapha</h3>
              <div className="text-4xl font-bold text-green-600 mb-2">{results.kapha_score}%</div>
              <div className="w-full bg-green-200 h-2 rounded-full overflow-hidden">
                <div className="bg-green-600 h-full" style={{width: `${results.kapha_score}%`}} />
              </div>
            </div>
          </div>

          {/* Constitution Type */}
          <div className="bg-gradient-to-r from-green-500 to-teal-500 text-white p-6 rounded-xl mb-6">
            <h2 className="text-2xl font-bold mb-2">Your Constitution Type</h2>
            <p className="text-3xl font-bold">{results.constitution_type}</p>
            <p className="text-green-100 mt-2">Dominant Dosha: {results.dominant_dosha}</p>
          </div>

          {/* Characteristics */}
          {results.characteristics && results.characteristics.length > 0 && (
            <div className="mb-6">
              <h3 className="text-xl font-bold text-gray-900 mb-3">Your Characteristics</h3>
              <div className="grid md:grid-cols-2 gap-3">
                {results.characteristics.map((char, idx) => (
                  <div key={idx} className="flex items-start space-x-2 p-3 bg-blue-50 rounded-lg">
                    <CheckCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{char}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {results.recommendations && results.recommendations.length > 0 && (
            <div className="mb-6">
              <h3 className="text-xl font-bold text-gray-900 mb-3">General Recommendations</h3>
              <div className="space-y-2">
                {results.recommendations.map((rec, idx) => (
                  <div key={idx} className="flex items-start space-x-2 p-3 bg-green-50 rounded-lg">
                    <Sparkles className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
                    <span className="text-gray-700">{rec}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex space-x-4">
            <button
              onClick={generateDietPlan}
              disabled={loading}
              className="flex-1 bg-green-600 text-white py-4 rounded-lg font-bold text-lg hover:bg-green-700 transition disabled:opacity-50 flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <FileText className="w-6 h-6" />
                  <span>Generate Personalized Diet Plan</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Diet Plan Display Page
const DietPlanPage = () => {
  const { plan_id } = useLocation().pathname.split('/').pop();
  const [loading, setLoading] = useState(true);
  const [plan, setPlan] = useState(null);
  const [patient, setPatient] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    loadPlan();
  }, []);

  const loadPlan = async () => {
    try {
      const planId = window.location.pathname.split('/').pop();
      const planResponse = await axios.get(`${API}/diet-plans/${planId}`, { 
        withCredentials: true 
      });
      setPlan(planResponse.data);
      
      const patientResponse = await axios.get(`${API}/patients/${planResponse.data.patient_id}`, {
        withCredentials: true
      });
      setPatient(patientResponse.data);
    } catch (error) {
      console.error('Error loading plan:', error);
    } finally {
      setLoading(false);
    }
  };

  const downloadPDF = async () => {
    setDownloading(true);
    try {
      const response = await axios.get(`${API}/diet-plans/${plan.id}/pdf`, {
        withCredentials: true,
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `diet_plan_${patient.name.replace(' ', '_')}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error('PDF download error:', error);
      alert('Error downloading PDF');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-green-600" />
      </div>
    );
  }

  if (!plan || !patient) return null;

  const planData = plan.plan_data;

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-6xl">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                7-Day Personalized Diet Plan
              </h1>
              <p className="text-gray-600">For {patient.name} • {patient.prakriti_results?.constitution_type}</p>
            </div>
            <button
              onClick={downloadPDF}
              disabled={downloading}
              className="bg-green-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-green-700 transition disabled:opacity-50 flex items-center space-x-2"
            >
              {downloading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Downloading...</span>
                </>
              ) : (
                <>
                  <FileText className="w-5 h-5" />
                  <span>Download PDF</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Plan Summary */}
        {planData.plan_summary && (
          <div className="bg-gradient-to-r from-green-500 to-teal-500 text-white p-6 rounded-xl mb-6">
            <h2 className="text-xl font-bold mb-2">Plan Overview</h2>
            <p className="text-green-50">{planData.plan_summary}</p>
          </div>
        )}

        {/* Daily Guidelines */}
        {planData.daily_guidelines && planData.daily_guidelines.length > 0 && (
          <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Daily Guidelines</h2>
            <div className="grid md:grid-cols-2 gap-3">
              {planData.daily_guidelines.map((guideline, idx) => (
                <div key={idx} className="flex items-start space-x-2 p-3 bg-blue-50 rounded-lg">
                  <CheckCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                  <span className="text-gray-700">{guideline}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Daily Meal Plans */}
        {planData.days && planData.days.map(day => (
          <div key={day.day} className="bg-white rounded-xl shadow-lg p-6 mb-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Day {day.day}: {day.day_name}
            </h2>
            
            <div className="space-y-6">
              {day.meals && day.meals.map((meal, mealIdx) => (
                <div key={mealIdx} className="border-l-4 border-green-500 pl-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-bold text-gray-900">{meal.meal_type}</h3>
                    <span className="text-sm text-gray-600 font-medium">{meal.time}</span>
                  </div>
                  
                  <div className="space-y-3">
                    {meal.items && meal.items.map((item, itemIdx) => (
                      <div key={itemIdx} className="bg-gray-50 p-4 rounded-lg">
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="font-semibold text-gray-900">{item.name}</h4>
                          <span className="text-sm text-green-600 font-medium">{item.quantity}</span>
                        </div>
                        {item.preparation && (
                          <p className="text-sm text-gray-600 mb-2">
                            <span className="font-medium">Preparation:</span> {item.preparation}
                          </p>
                        )}
                        {item.benefits && (
                          <p className="text-sm text-blue-600">
                            <span className="font-medium">Benefits:</span> {item.benefits}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}

        {/* Shopping List */}
        {planData.shopping_list && planData.shopping_list.length > 0 && (
          <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Shopping List</h2>
            <div className="grid md:grid-cols-3 gap-3">
              {planData.shopping_list.map((item, idx) => (
                <div key={idx} className="flex items-center space-x-2 p-2 bg-green-50 rounded">
                  <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                  <span className="text-sm text-gray-700">{item}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* General Tips */}
        {planData.general_tips && planData.general_tips.length > 0 && (
          <div className="bg-white rounded-xl shadow-lg p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">General Tips</h2>
            <div className="space-y-2">
              {planData.general_tips.map((tip, idx) => (
                <div key={idx} className="flex items-start space-x-2 p-3 bg-yellow-50 rounded-lg">
                  <Sparkles className="w-5 h-5 text-yellow-600 mt-0.5 flex-shrink-0" />
                  <span className="text-gray-700">{tip}</span>
                </div>
              ))}
            </div>
          </div>
        )}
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
            <Route path="/app/analysis/:patient_id" element={<ProtectedRoute><AnalysisPage /></ProtectedRoute>} />
            <Route path="/app/diet-plan/:plan_id" element={<ProtectedRoute><DietPlanPage /></ProtectedRoute>} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </div>
  );
}