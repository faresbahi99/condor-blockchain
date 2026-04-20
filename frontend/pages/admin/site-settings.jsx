import { useState, useEffect } from 'react';
import ProtectedRoute from '../../components/auth/ProtectedRoute';
import api from '../../lib/api';
import { toast } from 'react-hot-toast';

export default function SiteSettingsAdmin() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('hero');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await api.get('/site-settings');
      setSettings(res.data);
    } catch (err) {
      toast.error('Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/site-settings', settings);
      toast.success('Settings saved successfully!');
    } catch (err) {
      toast.error('Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const updateNested = (obj, path, value) => {
    const keys = path.split('.');
    let current = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!current[keys[i]]) current[keys[i]] = {};
      current = current[keys[i]];
    }
    current[keys[keys.length - 1]] = value;
    return { ...obj };
  };

  const handleChange = (path, value) => {
    setSettings(prev => updateNested({ ...prev }, path, value));
  };

  const addSlide = () => {
    setSettings(prev => ({
      ...prev,
      heroSlides: [...prev.heroSlides, { image: '', title: '', subtitle: '' }]
    }));
  };

  const removeSlide = (index) => {
    setSettings(prev => ({
      ...prev,
      heroSlides: prev.heroSlides.filter((_, i) => i !== index)
    }));
  };

  const addFeature = () => {
    setSettings(prev => ({
      ...prev,
      features: [...prev.features, { title: '', description: '', image: '', alt: '' }]
    }));
  };

  const removeFeature = (index) => {
    setSettings(prev => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== index)
    }));
  };

  const addStep = () => {
    setSettings(prev => ({
      ...prev,
      howItWorks: [...prev.howItWorks, { step: '', title: '', description: '', icon: '📦' }]
    }));
  };

  const removeStep = (index) => {
    setSettings(prev => ({
      ...prev,
      howItWorks: prev.howItWorks.filter((_, i) => i !== index)
    }));
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div></div>;

  return (
    <ProtectedRoute allowedRoles={['MANAGEMENT']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Content Management</h1>
              <p className="text-gray-500 mt-1">Manage all frontend content - slides, features, steps, and contact info</p>
            </div>
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition shadow-md flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
              )}
              Save All Changes
            </button>
          </div>

          {/* Tabs */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-6">
            <div className="flex flex-wrap border-b border-gray-200">
              {[
                { id: 'hero', label: 'Hero Slider', icon: '🎬' },
                { id: 'features', label: 'Features', icon: '✨' },
                { id: 'howitworks', label: 'How It Works', icon: '📋' },
                { id: 'contact', label: 'Contact & Map', icon: '📍' },
                { id: 'footer', label: 'Footer', icon: '📄' },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-6 py-3 text-sm font-medium transition-all duration-200 flex items-center gap-2 ${
                    activeTab === tab.id
                      ? 'text-blue-600 border-b-2 border-blue-600 bg-blue-50/50'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <span>{tab.icon}</span>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Hero Slider Tab */}
          {activeTab === 'hero' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold text-gray-800">Hero Slides</h2>
                <button onClick={addSlide} className="text-blue-600 hover:text-blue-700 text-sm flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                  Add Slide
                </button>
              </div>
              <div className="space-y-6">
                {settings.heroSlides.map((slide, idx) => (
                  <div key={idx} className="border rounded-lg p-5 bg-gray-50">
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="font-medium text-gray-800">Slide {idx + 1}</h3>
                      <button onClick={() => removeSlide(idx)} className="text-red-500 hover:text-red-700 text-sm">Remove</button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Image URL</label>
                        <input type="text" value={slide.image} onChange={(e) => handleChange(`heroSlides.${idx}.image`, e.target.value)} className="w-full border rounded-lg p-2" placeholder="https://..." />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                        <input type="text" value={slide.title} onChange={(e) => handleChange(`heroSlides.${idx}.title`, e.target.value)} className="w-full border rounded-lg p-2" />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Subtitle</label>
                        <textarea value={slide.subtitle} onChange={(e) => handleChange(`heroSlides.${idx}.subtitle`, e.target.value)} className="w-full border rounded-lg p-2" rows="2" />
                      </div>
                    </div>
                  </div>
                ))}
                {settings.heroSlides.length === 0 && <p className="text-center text-gray-500 py-8">No slides yet. Click "Add Slide" to start.</p>}
              </div>
            </div>
          )}

          {/* Features Tab */}
          {activeTab === 'features' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold text-gray-800">Features Section</h2>
                <button onClick={addFeature} className="text-blue-600 hover:text-blue-700 text-sm flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                  Add Feature
                </button>
              </div>
              <div className="space-y-6">
                {settings.features.map((feature, idx) => (
                  <div key={idx} className="border rounded-lg p-5 bg-gray-50">
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="font-medium text-gray-800">Feature {idx + 1}</h3>
                      <button onClick={() => removeFeature(idx)} className="text-red-500 hover:text-red-700 text-sm">Remove</button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                        <input type="text" value={feature.title} onChange={(e) => handleChange(`features.${idx}.title`, e.target.value)} className="w-full border rounded-lg p-2" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Image URL</label>
                        <input type="text" value={feature.image} onChange={(e) => handleChange(`features.${idx}.image`, e.target.value)} className="w-full border rounded-lg p-2" placeholder="https://..." />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                        <textarea value={feature.description} onChange={(e) => handleChange(`features.${idx}.description`, e.target.value)} className="w-full border rounded-lg p-2" rows="3" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Alt Text</label>
                        <input type="text" value={feature.alt || ''} onChange={(e) => handleChange(`features.${idx}.alt`, e.target.value)} className="w-full border rounded-lg p-2" />
                      </div>
                    </div>
                  </div>
                ))}
                {settings.features.length === 0 && <p className="text-center text-gray-500 py-8">No features yet. Click "Add Feature" to start.</p>}
              </div>
            </div>
          )}

          {/* How It Works Tab */}
          {activeTab === 'howitworks' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold text-gray-800">How It Works Steps</h2>
                <button onClick={addStep} className="text-blue-600 hover:text-blue-700 text-sm flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                  Add Step
                </button>
              </div>
              <div className="space-y-6">
                {settings.howItWorks.map((step, idx) => (
                  <div key={idx} className="border rounded-lg p-5 bg-gray-50">
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="font-medium text-gray-800">Step {idx + 1}</h3>
                      <button onClick={() => removeStep(idx)} className="text-red-500 hover:text-red-700 text-sm">Remove</button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Step Number</label>
                        <input type="text" value={step.step} onChange={(e) => handleChange(`howItWorks.${idx}.step`, e.target.value)} className="w-full border rounded-lg p-2" placeholder="01" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Icon (Emoji)</label>
                        <input type="text" value={step.icon} onChange={(e) => handleChange(`howItWorks.${idx}.icon`, e.target.value)} className="w-full border rounded-lg p-2" placeholder="📦" />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                        <input type="text" value={step.title} onChange={(e) => handleChange(`howItWorks.${idx}.title`, e.target.value)} className="w-full border rounded-lg p-2" />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                        <textarea value={step.description} onChange={(e) => handleChange(`howItWorks.${idx}.description`, e.target.value)} className="w-full border rounded-lg p-2" rows="2" />
                      </div>
                    </div>
                  </div>
                ))}
                {settings.howItWorks.length === 0 && <p className="text-center text-gray-500 py-8">No steps yet. Click "Add Step" to start.</p>}
              </div>
            </div>
          )}

          {/* Contact Tab */}
          {activeTab === 'contact' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-800 mb-6">Contact Information & Map</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                  <input type="text" value={settings.contact.address} onChange={(e) => handleChange('contact.address', e.target.value)} className="w-full border rounded-lg p-2 mb-4" />
                  <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                  <input type="email" value={settings.contact.email} onChange={(e) => handleChange('contact.email', e.target.value)} className="w-full border rounded-lg p-2 mb-4" />
                  <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                  <input type="text" value={settings.contact.phone} onChange={(e) => handleChange('contact.phone', e.target.value)} className="w-full border rounded-lg p-2 mb-4" />
                  <label className="block text-sm font-medium text-gray-700 mb-1">Working Hours</label>
                  <input type="text" value={settings.contact.workingHours} onChange={(e) => handleChange('contact.workingHours', e.target.value)} className="w-full border rounded-lg p-2 mb-4" />
                  <label className="block text-sm font-medium text-gray-700 mb-1">Support Email</label>
                  <input type="email" value={settings.contact.supportEmail} onChange={(e) => handleChange('contact.supportEmail', e.target.value)} className="w-full border rounded-lg p-2" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Map Latitude</label>
                  <input type="number" step="any" value={settings.contact.mapCoordinates?.lat || 36.0733} onChange={(e) => handleChange('contact.mapCoordinates.lat', parseFloat(e.target.value))} className="w-full border rounded-lg p-2 mb-4" />
                  <label className="block text-sm font-medium text-gray-700 mb-1">Map Longitude</label>
                  <input type="number" step="any" value={settings.contact.mapCoordinates?.lng || 4.7639} onChange={(e) => handleChange('contact.mapCoordinates.lng', parseFloat(e.target.value))} className="w-full border rounded-lg p-2 mb-4" />
                  <label className="block text-sm font-medium text-gray-700 mb-1">Map Zoom Level</label>
                  <input type="number" min="1" max="19" value={settings.contact.mapCoordinates?.zoom || 13} onChange={(e) => handleChange('contact.mapCoordinates.zoom', parseInt(e.target.value))} className="w-full border rounded-lg p-2" />
                </div>
              </div>
            </div>
          )}

          {/* Footer Tab */}
          {activeTab === 'footer' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-800 mb-6">Footer Settings</h2>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">About Text</label>
                <textarea value={settings.footer?.aboutText || ''} onChange={(e) => handleChange('footer.aboutText', e.target.value)} className="w-full border rounded-lg p-2" rows="3" placeholder="Empowering supply chains with blockchain and AI." />
              </div>
            </div>
          )}

          {/* Floating Save Button */}
          <div className="fixed bottom-8 right-8">
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-full shadow-lg transition flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
              )}
              Save All
            </button>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}