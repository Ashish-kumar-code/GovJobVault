import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { profilesAPI, documentsAPI, resumeAPI, getErrorMessage } from '../services/api';

const GENDER_OPTIONS = ['MALE', 'FEMALE', 'OTHER'];
const CATEGORY_OPTIONS = ['General', 'OBC', 'SC', 'ST', 'EWS'];

const EMPTY_FORM = {
  profileName: '', fullName: '', fatherName: '', motherName: '', dateOfBirth: '',
  gender: '', category: '', aadhaarNumber: '', phone: '', email: '',
  address: '', state: '', pincode: '',
  photoPath: '', signaturePath: '', aadhaarFrontPath: '', aadhaarBackPath: '',
  rollNumber: '', rollCode: '', marks: '', board: '', passingYear: '',
  linkedinUrl: '', skills: '', certificates: '', bodyMarks: '',
};

const DOC_TYPES = [
  { key: 'PHOTO', label: 'Photo', icon: '📷', pathField: 'photoPath' },
  { key: 'SIGNATURE', label: 'Signature', icon: '✍️', pathField: 'signaturePath' },
  { key: 'AADHAAR_FRONT', label: 'Aadhaar Front', icon: '🪪', pathField: 'aadhaarFrontPath' },
  { key: 'AADHAAR_BACK', label: 'Aadhaar Back', icon: '🪪', pathField: 'aadhaarBackPath' },
];

function FormInput({ label, name, value, onChange, type = 'text', required = false, placeholder = '' }) {
  const inputId = `profile-${name}`;
  return (
    <div>
      <label htmlFor={inputId} className="block text-sm font-medium text-gray-700 mb-1">
        {label}{required && <span className="text-red-500"> *</span>}
      </label>
      <input
        id={inputId}
        type={type}
        value={value}
        onChange={onChange}
        required={required}
        placeholder={placeholder}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-colors text-sm"
      />
    </div>
  );
}

function FormSelect({ label, name, value, onChange, options, placeholder }) {
  const selectId = `profile-${name}`;
  return (
    <div>
      <label htmlFor={selectId} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
      <select
        id={selectId}
        value={value}
        onChange={onChange}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-colors text-sm bg-white"
      >
        <option value="">{placeholder || 'Select...'}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

function FormSection({ title, children }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-6 mb-5">
      <h3 className="text-lg font-semibold text-gray-900 mb-4 pb-3 border-b border-gray-100">{title}</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {children}
      </div>
    </div>
  );
}

export default function ProfileForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = !!id;

  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(isEdit);
  const [error, setError] = useState('');

  // Document upload states
  const [uploadStatus, setUploadStatus] = useState({}); // { PHOTO: 'uploading'|'done'|'error' }
  const [uploadMsg, setUploadMsg] = useState({});
  const [resumeLoading, setResumeLoading] = useState(false);
  const [resumeMsg, setResumeMsg] = useState('');

  useEffect(() => {
    if (!isEdit) {
      setForm(EMPTY_FORM);
      setFetching(false);
      return;
    }
    setFetching(true);
    profilesAPI.getById(id)
      .then((res) => {
        const p = res.data.data || {};
        const nextForm = { ...EMPTY_FORM };
        for (const key of Object.keys(EMPTY_FORM)) {
          if (p[key] != null) nextForm[key] = String(p[key]);
        }
        nextForm.dateOfBirth = p.dateOfBirth || '';
        setForm(nextForm);
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load profile')))
      .finally(() => setFetching(false));
  }, [id, isEdit]);

  const set = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.profileName.trim()) { setError('Profile name is required'); return; }
    setLoading(true);
    const payload = {};
    for (const [k, v] of Object.entries(form)) { payload[k] = v === '' ? null : v; }
    try {
      if (isEdit) { await profilesAPI.update(id, payload); }
      else { await profilesAPI.create(payload); }
      navigate('/');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save profile'));
    } finally { setLoading(false); }
  };

  // ── Document Upload Handler ──
  const handleDocUpload = async (docType, file) => {
    if (!isEdit) { setUploadMsg((p) => ({ ...p, [docType]: 'Save the profile first, then upload documents.' })); return; }
    setUploadStatus((p) => ({ ...p, [docType]: 'uploading' }));
    setUploadMsg((p) => ({ ...p, [docType]: '' }));
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('type', docType);
      await documentsAPI.upload(id, fd);
      setUploadStatus((p) => ({ ...p, [docType]: 'done' }));
      setUploadMsg((p) => ({ ...p, [docType]: 'Uploaded successfully!' }));
      // Update form path field to show badge
      const pathField = DOC_TYPES.find((d) => d.key === docType)?.pathField;
      if (pathField) setForm((f) => ({ ...f, [pathField]: 'uploaded' }));
    } catch (err) {
      setUploadStatus((p) => ({ ...p, [docType]: 'error' }));
      setUploadMsg((p) => ({ ...p, [docType]: getErrorMessage(err, 'Upload failed') }));
    }
  };

  const handleDocDownload = async (docType) => {
    try {
      const res = await documentsAPI.download(id, docType);
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url; a.download = `${docType.toLowerCase()}.jpg`; a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setUploadStatus((p) => ({ ...p, [docType]: 'error' }));
      setUploadMsg((p) => ({ ...p, [docType]: getErrorMessage(err, 'Download failed — document may not exist yet.') }));
    }
  };

  if (fetching) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-10 h-10 border-4 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <button type="button" onClick={() => navigate('/')} className="text-sm text-gray-500 hover:text-primary-600 mb-2 inline-flex items-center gap-1">
          ← Back to Dashboard
        </button>
        <h1 className="text-2xl font-bold text-gray-900">{isEdit ? 'Edit Profile' : 'Create New Profile'}</h1>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6 text-sm">{error}</div>}

      <form onSubmit={handleSubmit}>
        <FormSection title="Profile Identity">
          <FormInput label="Profile Name" name="profileName" value={form.profileName} onChange={set('profileName')} required placeholder='e.g. "My SSC Profile"' />
        </FormSection>

        <FormSection title="Personal Details">
          <FormInput label="Full Name" name="fullName" value={form.fullName} onChange={set('fullName')} placeholder="As on Aadhaar" />
          <FormInput label="Father's Name" name="fatherName" value={form.fatherName} onChange={set('fatherName')} />
          <FormInput label="Mother's Name" name="motherName" value={form.motherName} onChange={set('motherName')} />
          <FormInput label="Date of Birth" name="dateOfBirth" value={form.dateOfBirth} onChange={set('dateOfBirth')} type="date" />
          <FormSelect label="Gender" name="gender" value={form.gender} onChange={set('gender')} options={GENDER_OPTIONS} />
          <FormSelect label="Category" name="category" value={form.category} onChange={set('category')} options={CATEGORY_OPTIONS} placeholder="Select category" />
          <FormInput label="Aadhaar Number" name="aadhaarNumber" value={form.aadhaarNumber} onChange={set('aadhaarNumber')} placeholder="1234 5678 9012" />
          <FormInput label="Phone" name="phone" value={form.phone} onChange={set('phone')} type="tel" placeholder="+91 9876543210" />
          <FormInput label="Email" name="email" value={form.email} onChange={set('email')} type="email" placeholder="you@example.com" />
        </FormSection>

        <FormSection title="Address">
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="profile-address" className="block text-sm font-medium text-gray-700 mb-1">Full Address</label>
            <textarea id="profile-address" value={form.address} onChange={set('address')} rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-colors text-sm" />
          </div>
          <FormInput label="State" name="state" value={form.state} onChange={set('state')} />
          <FormInput label="Pincode" name="pincode" value={form.pincode} onChange={set('pincode')} />
        </FormSection>

        {/* ═══ Document Upload Section (only visible in Edit mode) ═══ */}
        {isEdit && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-5">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 pb-3 border-b border-gray-100">📎 Upload Documents</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {DOC_TYPES.map((dt) => {
                const hasDoc = !!form[dt.pathField];
                const status = uploadStatus[dt.key];
                return (
                  <div key={dt.key} className={`border rounded-lg p-4 ${hasDoc ? 'border-green-200 bg-green-50/50' : 'border-gray-200'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-semibold text-gray-700">{dt.icon} {dt.label}</span>
                      {hasDoc && <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold">UPLOADED</span>}
                    </div>
                    <input type="file" accept="image/jpeg,image/png"
                      aria-label={`Upload ${dt.label}`}
                      onChange={(e) => e.target.files[0] && handleDocUpload(dt.key, e.target.files[0])}
                      className="block w-full text-xs text-gray-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-primary-50 file:text-primary-700 file:font-medium hover:file:bg-primary-100 cursor-pointer"
                      disabled={status === 'uploading'} />
                    {status === 'uploading' && <p className="text-xs text-blue-600 mt-1">Uploading...</p>}
                    {uploadMsg[dt.key] && (
                      <p className={`text-xs mt-1 ${status === 'error' ? 'text-red-600' : 'text-green-600'}`}>{uploadMsg[dt.key]}</p>
                    )}
                    {hasDoc && (
                      <button type="button" onClick={() => handleDocDownload(dt.key)}
                        className="text-xs text-primary-600 font-medium hover:underline mt-1">⬇ Download</button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <FormSection title="Education Details">
          <FormInput label="Roll Number" name="rollNumber" value={form.rollNumber} onChange={set('rollNumber')} />
          <FormInput label="Roll Code" name="rollCode" value={form.rollCode} onChange={set('rollCode')} />
          <FormInput label="Marks / Percentage" name="marks" value={form.marks} onChange={set('marks')} placeholder="e.g. 85%" />
          <FormInput label="Board / University" name="board" value={form.board} onChange={set('board')} />
          <FormInput label="Passing Year" name="passingYear" value={form.passingYear} onChange={set('passingYear')} placeholder="e.g. 2023" />
        </FormSection>

        <FormSection title="Professional Details">
          <FormInput label="LinkedIn URL" name="linkedinUrl" value={form.linkedinUrl} onChange={set('linkedinUrl')} type="url" />
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="profile-skills" className="block text-sm font-medium text-gray-700 mb-1">Skills</label>
            <textarea id="profile-skills" value={form.skills} onChange={set('skills')} rows={2} placeholder="e.g. Java, React, SQL"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-colors text-sm" />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="profile-certificates" className="block text-sm font-medium text-gray-700 mb-1">Certificates</label>
            <textarea id="profile-certificates" value={form.certificates} onChange={set('certificates')} rows={2} placeholder="e.g. AWS Certified"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition-colors text-sm" />
          </div>
        </FormSection>

        <FormSection title="Other Details">
          <FormInput label="Body Marks / Identification" name="bodyMarks" value={form.bodyMarks} onChange={set('bodyMarks')} placeholder="e.g. Mole on left cheek" />
        </FormSection>

        <div className="flex flex-wrap items-center gap-3 mt-6">
          <button type="submit" disabled={loading}
            className="bg-primary-600 text-white px-6 py-2.5 rounded-lg font-semibold hover:bg-primary-700 active:scale-[0.98] disabled:opacity-50 transition-all">
            {loading ? 'Saving...' : (isEdit ? 'Update Profile' : 'Create Profile')}
          </button>
          {isEdit && (
            <button type="button" disabled={resumeLoading}
              onClick={async () => {
                setResumeLoading(true); setResumeMsg('');
                try {
                  const res = await resumeAPI.generate(parseInt(id, 10));
                  const blob = new Blob([res.data], { type: 'application/pdf' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a'); a.href = url;
                  a.download = (form.fullName || form.profileName || 'resume').replace(/[^a-zA-Z0-9]/g, '_') + '_Resume.pdf';
                  a.click(); URL.revokeObjectURL(url);
                  setResumeMsg('✅ Resume downloaded!');
                } catch (err) { setResumeMsg(`❌ ${getErrorMessage(err, 'Failed to generate resume')}`); }
                finally { setResumeLoading(false); }
              }}
              className="px-5 py-2.5 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700 active:scale-[0.98] disabled:opacity-50 transition-all">
              {resumeLoading ? 'Generating...' : '📄 Generate Resume'}
            </button>
          )}
          <button type="button" onClick={() => navigate('/')}
            className="px-6 py-2.5 border border-gray-300 rounded-lg font-medium text-gray-700 hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          {resumeMsg && <span className="text-sm font-medium ml-2">{resumeMsg}</span>}
        </div>
      </form>
    </div>
  );
}
