import { CheckCircle2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import NepaliDatePicker from '../../components/NepaliDatePicker.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useOfflineServiceQueue } from '../../context/OfflineServiceQueueContext.jsx';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import api from '../../services/api.js';
import { createServiceFormData } from '../../services/offlineServiceQueue.js';
import { PHIDIM_WARD_OPTIONS } from '../../utils/formatters.js';
import { getTodayAdDate } from '../../utils/nepaliDate.js';

const makeSubmissionToken = () =>
  `sub_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const makeFarmerAddress = (farmer) =>
  farmer.address ||
  [farmer.villageTole, farmer.wardNumber ? `Ward ${farmer.wardNumber}` : '', 'Phidim']
    .filter(Boolean)
    .join(', ');

const breedOptionsByAnimal = {
  Cow: ['स्थानीय', 'होलेस्टेन', 'जर्सी', 'गिर', 'हरियाना', 'साइवाल'],
  Buffalo: ['मुर्रा'],
  Goat: ['बोयर'],
  Other: ['स्थानीय'],
};
const animalColorOptions = ['कालो', 'खैरो', 'माली', 'सेतो', 'दार्मी'];
const animalName = (type) =>
  ({ Cow: 'गाई', Buffalo: 'भैंसी', Goat: 'बाख्रा', Other: 'बंगुर' }[type] || 'बंगुर');

export default function ProviderServiceFormPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { enqueueSubmission, isOnline } = useOfflineServiceQueue();
  const prefill = location.state || {};

  const [farmers, setFarmers] = useState([]);
  const [animals, setAnimals] = useState([]);
  const [selectedFarmer, setSelectedFarmer] = useState(null);
  const [selectedAnimal, setSelectedAnimal] = useState(null);
  const [farmerMode, setFarmerMode] = useState(() => (navigator.onLine ? 'registered' : 'manual'));
  const [animalMode, setAnimalMode] = useState(() => (navigator.onLine ? 'registered' : 'manual'));
  const [form, setForm] = useState({
    farmerId: prefill.farmerId || '',
    farmerName: '',
    farmerPhone: '',
    farmerWard: '',
    farmerAddress: '',
    animalId: prefill.animalId || '',
    animalType: 'Cow',
    animalTagNumber: '',
    animalBreed: '',
    animalAgeLactation: '',
    animalColor: '',
    animalOrigin: 'Local',
    bookingId: prefill.bookingId || '',
    serviceDate: getTodayAdDate(),
    probableRepeatDate: '',
    calvingDate: '',
    semenBreed: '',
    semenBatchNumber: '',
    serviceLocation: prefill.serviceLocation || '',
    serviceCharge: '150',
    remarks: '',
    attemptCount: '1',
    pregnancyCheckDate: '',
    pregnancyResult: '',
    status: 'Completed',
  });
  const [attachment, setAttachment] = useState(null);
  const [submissionToken, setSubmissionToken] = useState(makeSubmissionToken);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successRecord, setSuccessRecord] = useState(null);

  useEffect(() => {
    if (!isOnline) {
      return;
    }

    api.get('/farmers?limit=100').then((res) => {
      setFarmers(res.data.data || []);
    }).catch((err) => {
      setError(err.friendlyMessage || 'Failed to load farmers.');
    });
  }, [isOnline]);

  useEffect(() => {
    if (farmerMode !== 'registered' || !form.farmerId) {
      setAnimals([]);
      setSelectedFarmer(null);
      setSelectedAnimal(null);
      return;
    }

    const farmer = farmers.find((item) => item._id === form.farmerId) || null;
    setSelectedFarmer(farmer);
    if (farmer) {
      setForm((previous) => ({
        ...previous,
        farmerAddress: previous.farmerAddress || makeFarmerAddress(farmer),
        serviceLocation:
          previous.serviceLocation ||
          [farmer.villageTole, farmer.wardNumber ? `Ward ${farmer.wardNumber}` : '', 'Phidim']
            .filter(Boolean)
            .join(', '),
      }));
    }

    if (!isOnline) return;

    api.get(`/animals?farmerId=${form.farmerId}&limit=100`).then((res) => {
      const list = res.data.data || [];
      setAnimals(list);
      const animal = list.find((item) => item._id === form.animalId) || null;
      setSelectedAnimal(animal);
      if (animal) {
        setForm((previous) => ({
          ...previous,
          animalType: animal.animalType,
          animalTagNumber: animal.tagNumber || '',
          animalBreed: animal.breed || breedOptionsByAnimal[animal.animalType]?.[0] || '',
          animalAgeLactation: previous.animalAgeLactation || animal.age || '',
          animalColor: previous.animalColor || animal.color || '',
        }));
      }
    }).catch((err) => {
      setError(err.friendlyMessage || 'Failed to load this farmer’s registered animals.');
    });
  }, [farmerMode, form.farmerId, form.animalId, farmers, isOnline]);

  const handleFarmerModeChange = (mode) => {
    setFarmerMode(mode);
    setSelectedFarmer(null);
    setSelectedAnimal(null);
    setAnimals([]);
    if (mode === 'manual') {
      setAnimalMode('manual');
      setForm((previous) => ({
        ...previous,
        farmerId: '',
        animalId: '',
        bookingId: '',
      }));
    } else {
      setForm((previous) => ({
        ...previous,
        farmerId: '',
        farmerAddress: '',
        animalId: '',
        bookingId: '',
      }));
    }
  };

  const handleFarmerSelect = (farmerId) => {
    const farmer = farmers.find((item) => item._id === farmerId);
    setSelectedFarmer(farmer || null);
    setSelectedAnimal(null);
    setForm((previous) => ({
      ...previous,
      farmerId,
      farmerAddress: farmer ? makeFarmerAddress(farmer) : '',
      animalId: '',
      animalType: 'Cow',
      animalTagNumber: '',
      animalBreed: '',
      animalAgeLactation: '',
      serviceLocation: farmer
        ? [farmer.villageTole, farmer.wardNumber ? `Ward ${farmer.wardNumber}` : '', 'Phidim']
            .filter(Boolean)
            .join(', ')
        : previous.serviceLocation,
    }));
  };

  const handleAnimalModeChange = (mode) => {
    setAnimalMode(mode);
    setSelectedAnimal(null);
    setForm((previous) => ({
      ...previous,
      animalId: '',
      animalType: 'Cow',
      animalTagNumber: '',
      animalBreed: '',
      animalAgeLactation: '',
    }));
  };

  const handleAnimalSelect = (animalId) => {
    const animal = animals.find((item) => item._id === animalId);
    setSelectedAnimal(animal || null);
    setForm((previous) => ({
      ...previous,
      animalId,
      animalType: animal?.animalType || 'Cow',
      animalTagNumber: animal?.tagNumber || '',
      animalBreed: animal?.breed || breedOptionsByAnimal[animal?.animalType || 'Cow']?.[0] || '',
      animalAgeLactation: animal?.age || '',
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccessRecord(null);

    const farmerName = selectedFarmer?.fullName || form.farmerName.trim();
    const farmerPhone = selectedFarmer?.mobileNumber || form.farmerPhone.trim();
    const farmerWard = selectedFarmer?.wardNumber || Number(form.farmerWard);
    const animalType = selectedAnimal?.animalType || form.animalType;
    const animalBreed = form.animalBreed.trim() || selectedAnimal?.breed || '';

    if (
      (farmerMode === 'registered' && !form.farmerId) ||
      !farmerName ||
      !farmerPhone ||
      !farmerWard ||
      !form.farmerAddress.trim() ||
      (animalMode === 'registered' && !form.animalId) ||
      !animalType ||
      !animalBreed ||
      !form.semenBreed.trim()
    ) {
      setError('कृषकको नाम, फोन, वडा, ठेगाना, पशुको किसिम/जात र प्रयोग गरिएको सिमेन आवश्यक छन्।');
      return;
    }

    try {
      setSubmitting(true);
      const fields = {
        farmerName,
        farmerPhone,
        farmerWard: String(farmerWard),
        farmerAddress: form.farmerAddress.trim(),
        animalType,
        animalTagNumber: form.animalTagNumber.trim(),
        animalBreed,
        animalAgeLactation: form.animalAgeLactation.trim(),
        animalColor: form.animalColor.trim(),
        animalOrigin: form.animalOrigin,
        serviceDate: form.serviceDate,
        semenBreed: form.semenBreed.trim(),
        semenBatchNumber: form.semenBatchNumber.trim(),
        serviceLocation: form.farmerAddress.trim(),
        attemptCount: String(Math.max(1, Number(form.attemptCount) || 1)),
        pregnancyResult: form.pregnancyResult,
        remarks: form.remarks.trim(),
        status: form.status,
        submissionToken,
      };
      if (form.farmerId) fields.farmerId = form.farmerId;
      if (form.animalId) fields.animalId = form.animalId;
      if (form.bookingId) fields.bookingId = form.bookingId;
      if (form.probableRepeatDate) fields.probableRepeatDate = form.probableRepeatDate;
      if (form.calvingDate) fields.calvingDate = form.calvingDate;
      if (form.pregnancyCheckDate) fields.pregnancyCheckDate = form.pregnancyCheckDate;

      let queued = false;
      if (!isOnline || !navigator.onLine) {
        await enqueueSubmission({ token: submissionToken, fields, attachment });
        queued = true;
      } else {
        try {
          const res = await api.post(
            '/ai-services',
            createServiceFormData({ fields, attachment }),
            { headers: { 'Content-Type': 'multipart/form-data' } }
          );
          setSuccessRecord(res.data.record);
        } catch (requestError) {
          const canRetryLater =
            !requestError.response ||
            requestError.status >= 500 ||
            requestError.status === 408 ||
            requestError.status === 429;
          if (!canRetryLater) throw requestError;
          await enqueueSubmission({ token: submissionToken, fields, attachment });
          queued = true;
        }
      }

      if (queued) setSuccessRecord({ queued: true });
      setSubmissionToken(makeSubmissionToken());
      setForm((previous) => ({
        ...previous,
        animalId: '',
        animalType: 'Cow',
        animalTagNumber: '',
        animalBreed: '',
        animalAgeLactation: '',
        bookingId: '',
        probableRepeatDate: '',
        calvingDate: '',
        semenBreed: '',
        semenBatchNumber: '',
        remarks: '',
      }));
      setSelectedAnimal(null);
      setAttachment(null);
    } catch (err) {
      setError(err.friendlyMessage || 'Failed to save AI service record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout
      title="कृत्रिम गर्भाधान सेवा अभिलेख"
      breadcrumb="कृत्रिम गर्भाधान प्रदायक / नयाँ अभिलेख"
    >
      <div className="max-w-3xl rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
        {!isOnline && (
          <div className="mb-5 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
            इन्टरनेट उपलब्ध छैन। दर्ता कृषक/पशु सूची नखुल्न सक्छ; म्यानुअल विवरण भरेर अभिलेख सुरक्षित गर्नुहोस्। इन्टरनेट फर्केपछि र खातामा पुनः जडान भएपछि अभिलेख आफैँ पठाइनेछ।
          </div>
        )}
        {successRecord && (
          <div className="mb-6 flex items-start justify-between gap-4 rounded-md border border-green-200 bg-green-50 p-4">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-700" />
              <div>
                <p className="text-sm font-semibold text-green-900">
                  कृत्रिम गर्भाधान अभिलेख ({successRecord.serviceId})
                </p>
                <p className="mt-0.5 text-xs text-green-800">
                  {successRecord.queued
                    ? 'अभिलेख यस उपकरणमा सुरक्षित भयो। इन्टरनेट र खातामा जडान भएपछि स्वचालित रूपमा समक्रमण हुनेछ।'
                    : 'The service record and municipal dashboard statistics have been updated.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/provider/history')}
              className="shrink-0 cursor-pointer text-xs font-semibold text-green-800 underline"
            >
              अभिलेख हेर्नुहोस्
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="space-y-4">
            <h3 className="border-b border-slate-200 pb-2 text-sm font-semibold text-slate-900">
              कृषक विवरण
            </h3>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">कृषक प्रविष्टि *</label>
              <select
                value={farmerMode}
                onChange={(event) => handleFarmerModeChange(event.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="registered">दर्ता कृषक छान्नुहोस्</option>
                <option value="manual">कृषक विवरण म्यानुअल प्रविष्ट गर्नुहोस्</option>
              </select>
            </div>

            {farmerMode === 'registered' ? (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">दर्ता कृषक *</label>
                  <select
                    required
                    value={form.farmerId}
                    onChange={(event) => handleFarmerSelect(event.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">-- दर्ता कृषक छान्नुहोस् --</option>
                    {farmers.map((farmer) => (
                      <option key={farmer._id} value={farmer._id}>
                        {farmer.fullName} (Ward {farmer.wardNumber} · {farmer.mobileNumber})
                      </option>
                    ))}
                  </select>
                </div>
                {selectedFarmer && (
                  <div className="grid grid-cols-1 gap-4 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
                    <div>
                      <p className="font-semibold text-slate-800">कृषक नाम</p>
                      <p className="mt-1 text-slate-600">{selectedFarmer.fullName}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">वडा नं.</p>
                      <p className="mt-1 text-slate-600">वडा {selectedFarmer.wardNumber}</p>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-800">ठाउँको नाम *</label>
                      <input
                        type="text"
                        required
                        value={form.farmerAddress}
                        onChange={(event) => setForm({ ...form, farmerAddress: event.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">कृषक नाम *</label>
                  <input
                    required
                    type="text"
                    value={form.farmerName}
                    onChange={(event) => setForm({ ...form, farmerName: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">वडा नं. *</label>
                  <select
                    required
                    value={form.farmerWard}
                    onChange={(event) => setForm({ ...form, farmerWard: event.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">वडा छान्नुहोस्</option>
                    {PHIDIM_WARD_OPTIONS.map((ward) => (
                      <option key={ward} value={ward}>वडा {ward}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">ठाउँको नाम *</label>
                  <input
                    required
                    type="text"
                    value={form.farmerAddress}
                    onChange={(event) => setForm({ ...form, farmerAddress: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h3 className="border-b border-slate-200 pb-2 text-sm font-semibold text-slate-900">
              पशु विवरण
            </h3>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">पशु प्रविष्टि *</label>
              <select
                value={animalMode}
                disabled={farmerMode === 'manual'}
                onChange={(event) => handleAnimalModeChange(event.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
              >
                <option value="registered">दर्ता पशु छान्नुहोस्</option>
                <option value="manual">पशु विवरण म्यानुअल प्रविष्ट गर्नुहोस्</option>
              </select>
            </div>

            {animalMode === 'registered' ? (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">दर्ता पशु *</label>
                  <select
                    required
                    disabled={!form.farmerId}
                    value={form.animalId}
                    onChange={(event) => handleAnimalSelect(event.target.value)}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                  >
                    <option value="">
                      {form.farmerId
                        ? animals.length > 0
                          ? '-- पशु छान्नुहोस् --'
                          : 'यो कृषकको कुनै दर्ता पशु छैन'
                        : 'पहिला कृषक छान्नुहोस्'}
                    </option>
                    {animals.map((animal) => (
                      <option key={animal._id} value={animal._id}>
                        {animal.animalType} — Tag: {animal.tagNumber} ({animal.breed})
                      </option>
                    ))}
                  </select>
                </div>
                {selectedAnimal && (
                  <div className="grid grid-cols-1 gap-4 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
                    <div>
                      <p className="font-semibold text-slate-800">किसिम</p>
                      <p className="mt-1 text-slate-600">{animalName(selectedAnimal.animalType)}</p>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-800">जात *</label>
                      <select
                        required
                        value={form.animalBreed}
                        onChange={(event) => setForm({ ...form, animalBreed: event.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        {!breedOptionsByAnimal[form.animalType]?.includes(form.animalBreed) && form.animalBreed && (
                          <option value={form.animalBreed}>{form.animalBreed}</option>
                        )}
                        {breedOptionsByAnimal[form.animalType]?.map((breed) => (
                          <option key={breed} value={breed}>{breed}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">नाम / संकेत नं.</p>
                      <p className="mt-1 text-slate-600">{selectedAnimal.tagNumber}</p>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-800">वेत / उमेर / वर्ष</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={form.animalAgeLactation}
                        onChange={(event) => setForm({ ...form, animalAgeLactation: event.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-800">किसिमको अवस्था</label>
                      <select
                        value={form.animalOrigin}
                        onChange={(event) => setForm({ ...form, animalOrigin: event.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="Local">स्थानीय</option>
                        <option value="Improved">उन्नत</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-800">रंग</label>
                      <select
                        value={form.animalColor}
                        onChange={(event) => setForm({ ...form, animalColor: event.target.value })}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                      >
                        <option value="">रंग छान्नुहोस्</option>
                        {animalColorOptions.map((color) => <option key={color} value={color}>{color}</option>)}
                      </select>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">किसिम *</label>
                  <select
                    value={form.animalType}
                    onChange={(event) => {
                      const animalType = event.target.value;
                      setForm({
                        ...form,
                        animalType,
                        animalBreed: breedOptionsByAnimal[animalType]?.[0] || '',
                      });
                    }}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Cow">गाई</option>
                    <option value="Buffalo">भैंसी</option>
                    <option value="Goat">बाख्रा</option>
                    <option value="Other">बंगुर</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">जात *</label>
                  <select
                    required
                    value={form.animalBreed}
                    onChange={(event) => setForm({ ...form, animalBreed: event.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">जात छान्नुहोस्</option>
                    {breedOptionsByAnimal[form.animalType]?.map((breed) => (
                      <option key={breed} value={breed}>{breed}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">किसिमको अवस्था</label>
                  <select
                    value={form.animalOrigin}
                    onChange={(event) => setForm({ ...form, animalOrigin: event.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Local">स्थानीय</option>
                    <option value="Improved">उन्नत</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">रंग</label>
                  <select
                    value={form.animalColor}
                    onChange={(event) => setForm({ ...form, animalColor: event.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">रंग छान्नुहोस्</option>
                    {animalColorOptions.map((color) => <option key={color} value={color}>{color}</option>)}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">नाम / संकेत नं.</label>
                  <input
                    type="text"
                    value={form.animalTagNumber}
                    onChange={(event) => setForm({ ...form, animalTagNumber: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">वेत / उमेर / वर्ष</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.animalAgeLactation}
                    onChange={(event) => setForm({ ...form, animalAgeLactation: event.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </section>

          <section className="space-y-4">
            <h3 className="border-b border-slate-200 pb-2 text-sm font-semibold text-slate-900">
              अन्य विवरण
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">सिमेन नं.</label>
                <input
                  type="text"
                  value={form.semenBatchNumber}
                  onChange={(event) => setForm({ ...form, semenBatchNumber: event.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">प्रयोग गरिएको सिमेन *</label>
                <select
                  required
                  value={form.semenBreed}
                  onChange={(event) => setForm({ ...form, semenBreed: event.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">सिमेन छान्नुहोस्</option>
                  <option value="Jersey">जर्सी</option>
                  <option value="Holstein">होलस्टिन</option>
                  <option value="Murrah">मुर्रा</option>
                  <option value="Gir">गिर</option>
                  <option value="Sahiwal">साहिवाल</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">कृत्रिम गर्भाधान मिति *</label>
                <NepaliDatePicker
                  required
                  value={form.serviceDate}
                  onChange={(value) => setForm({ ...form, serviceDate: value })}
                  ariaLabel="कृत्रिम गर्भाधान मिति"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">कृषक सम्पर्क नम्बर *</label>
                <input
                  type="tel"
                  required
                  value={form.farmerPhone}
                  onChange={(event) => setForm({ ...form, farmerPhone: event.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">पटक</label>
                <input
                  type="number"
                  min="1"
                  value={form.attemptCount}
                  onChange={(event) => setForm({ ...form, attemptCount: event.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">गर्भ परिक्षण मिति</label>
                <NepaliDatePicker
                  value={form.pregnancyCheckDate}
                  onChange={(value) => setForm({ ...form, pregnancyCheckDate: value })}
                  ariaLabel="गर्भ परिक्षण मिति"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">गर्भ परिक्षण (+/-)</label>
                <select
                  value={form.pregnancyResult}
                  onChange={(event) => setForm({ ...form, pregnancyResult: event.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">छान्नुहोस्</option>
                  <option value="Positive">+ (धनात्मक)</option>
                  <option value="Negative">- (ऋणात्मक)</option>
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">कैफियत</label>
                <textarea
                  rows={3}
                  value={form.remarks}
                  onChange={(event) => setForm({ ...form, remarks: event.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </section>

          <div className="flex justify-end border-t border-slate-200 pt-3">
            <button
              type="submit"
              disabled={submitting}
              className="cursor-pointer rounded-md bg-green-700 px-6 py-2.5 text-sm font-medium text-white hover:bg-green-800 disabled:opacity-60"
            >
              {submitting ? 'सुरक्षित गरिँदैछ...' : 'अभिलेख सुरक्षित गर्नुहोस्'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}
