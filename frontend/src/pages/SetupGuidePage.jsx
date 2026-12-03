import { ArrowLeft, CheckCircle2, Database, KeyRound, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import LanguageToggle from '../components/LanguageToggle.jsx';
import LocalizedContent from '../components/LocalizedContent.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function SetupGuidePage() {
  const { systemStatus } = useAuth();

  const statusRow = (label, ok) => (
    <div className="flex items-center justify-between py-2.5 border-b border-slate-100 last:border-b-0 text-sm">
      <span className="text-slate-700 font-medium">{label}</span>
      {ok ? (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700">
          <CheckCircle2 className="w-4 h-4" />
          Configured
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <ShieldAlert className="w-4 h-4" />
          Pending Setup
        </span>
      )}
    </div>
  );

  return (
    <LocalizedContent>
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6">
      <div className="fixed top-3 right-3 z-30">
        <LanguageToggle />
      </div>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Portal</span>
          </Link>
          <span className="text-xs text-slate-500">Phidim Municipality Deployment Guide</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h1 className="text-xl font-bold text-slate-900">
            System Connection Status
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Firebase Authentication and MongoDB Atlas persistence are automatically managed for Phidim Municipality AI Service Management System.
          </p>

          <div className="mt-5 bg-slate-50 border border-slate-200 rounded-md px-4 py-2">
            {statusRow('MongoDB Atlas Database', systemStatus.mongoConnected)}
            {statusRow('Firebase Token Verification', systemStatus.firebaseAdminConfigured)}
            {statusRow('Firebase Google Sign-In', systemStatus.firebaseClientConfigured)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2 text-slate-900 font-semibold">
            <KeyRound className="w-4 h-4 text-green-700" />
            <h2>Google Sign-In & Role Assignment</h2>
          </div>
          <p className="text-sm text-slate-700">
            Users sign in directly with their Google accounts. The municipal administrator account (<code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">itophidimmun2023@gmail.com</code>) automatically signs in as <strong>Super Admin</strong>.
          </p>
          <p className="text-sm text-slate-700">
            From the Super Admin panel, add AI Service Providers using their Gmail address; when they sign in with Google, they are routed to their Technician Dashboard automatically. Livestock farmers can sign in with Google and complete their ward registration immediately.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
          <div className="flex items-center gap-2 text-slate-900 font-semibold">
            <Database className="w-4 h-4 text-green-700" />
            <h2>Database & Real-Time Service Status</h2>
          </div>
          <p className="text-sm text-slate-700">
            {systemStatus.mongoConnected
              ? 'MongoDB Atlas is connected and Wards 1–14 of Phidim Municipality are ready.'
              : systemStatus.mongoStatusReason || 'Waiting for MongoDB Atlas connection.'}
          </p>
        </div>
      </div>
    </div>
    </LocalizedContent>
  );
}
