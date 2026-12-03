import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import AIService from '../models/AIService.js';
import Animal from '../models/Animal.js';
import Farmer from '../models/Farmer.js';
import Provider from '../models/Provider.js';
import User from '../models/User.js';

const providersSeed = [
  ['narayan.thapa@fms.local', 'नारायण कुमार थापा', '9842600111', 1, 'फिदिम बजार'],
  ['shankar.rai@fms.local', 'शंकर कुमार राई', '9842600222', 2, 'आंगनपानी'],
  ['arjun.thapa@fms.local', 'अर्जुन थापा', '9842600333', 4, 'सिरिबारी'],
  ['sarita.pant@fms.local', 'सरिता पन्त', '9842600444', 6, 'मङसेवा'],
  ['ramsharan.thapa@fms.local', 'रामशरण थापा', '9842600555', 9, 'पाँचामे'],
];

const farmersSeed = [
  ['sita.limbu@fms.local', 'सीता लिम्बु', '9801100111', 1, 'फिदिम बजार'],
  ['indra.rai@fms.local', 'इन्द्र राय', '9801100222', 2, 'आंगनपानी'],
  ['maya.karki@fms.local', 'माया कार्की', '9801100333', 3, 'बालाङ्चा'],
  ['laxmi.magarde@fms.local', 'लक्ष्मी मगरडी', '9801100444', 4, 'सिरिबारी'],
  ['ganesh.tamang@fms.local', 'गणेश तमाङ', '9801100555', 5, 'सिद्धिनगर'],
  ['kumari.shrestha@fms.local', 'कुमारी श्रेष्ठ', '9801100666', 6, 'मङसेवा'],
  ['dhan.bahadur@fms.local', 'धन बहादुर खड्का', '9801100777', 7, 'मेमेथुङ'],
  ['sukmaya.rai@fms.local', 'सुकमाया राय', '9801100888', 8, 'सिदिङबा'],
  ['hari.prasad@fms.local', 'हरि प्रसाद भट्टराई', '9801100999', 9, 'पाँचामे'],
  ['kamala.tamang@fms.local', 'कमला तमाङ', '9801101000', 10, 'याङवरक'],
];

const seed = async () => {
  const connected = await connectDB();
  if (!connected) {
    console.error('[Seed] MongoDB connection failed.');
    process.exit(1);
  }

  const providerProfiles = [];
  for (const [email, fullName, mobileNumber, wardNumber, address] of providersSeed) {
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        email,
        name: fullName,
        phone: mobileNumber,
        role: 'admin',
        wardNumber,
        preferredLanguage: 'ne',
        isActive: true,
      });
    }
    let provider = await Provider.findOne({ userId: user._id });
    if (!provider) {
      provider = await Provider.create({
        userId: user._id,
        fullName,
        mobileNumber,
        email,
        licenseNumber: `LIC-${wardNumber}${String(providerProfiles.length + 1).padStart(2, '0')}`,
        specialization: 'कृत्रिम गर्भाधान प्राविधिक',
        wardNumber,
        assignedWards: [wardNumber],
        serviceAreaName: address,
        permanentAddress: `वडा नं. ${wardNumber}, फिदिम नगरपालिका, पाँचथर`,
        availability: 'Available',
        isActive: true,
      });
    }
    providerProfiles.push(provider);
  }

  const farmerProfiles = [];
  for (const [email, fullName, mobileNumber, wardNumber, villageTole] of farmersSeed) {
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        email,
        name: fullName,
        phone: mobileNumber,
        role: 'farmer',
        wardNumber,
        preferredLanguage: 'ne',
        isActive: true,
      });
    }
    let farmer = await Farmer.findOne({ userId: user._id });
    if (!farmer) {
      farmer = await Farmer.create({
        userId: user._id,
        fullName,
        mobileNumber,
        email,
        wardNumber,
        villageTole,
        address: `${villageTole}, वडा नं. ${wardNumber}, फिदिम नगरपालिका`,
        isActive: true,
      });
    }
    farmerProfiles.push(farmer);
  }

  const animalTemplates = [
    ['Cow', 'जर्सी', 'खैरो', 'Local'],
    ['Buffalo', 'मुर्रा', 'कालो', 'Improved'],
    ['Goat', 'स्थानीय बाख्रा', 'रातो', 'Local'],
  ];
  const animalProfiles = [];
  for (let i = 0; i < farmerProfiles.length; i += 1) {
    const [animalType, breed, color, origin] = animalTemplates[i % animalTemplates.length];
    const farmer = farmerProfiles[i];
    const tagNumber = `PHD-${String(i + 1).padStart(3, '0')}`;
    let animal = await Animal.findOne({ tagNumber });
    if (!animal) {
      animal = await Animal.create({
        animalId: `AN-${String(i + 1).padStart(4, '0')}`,
        farmerId: farmer._id,
        animalType,
        animalName: i % 2 === 0 ? `पशु ${i + 1}` : '',
        tagNumber,
        breed,
        age: `${3 + (i % 5)} वर्ष`,
        gender: 'Female',
        color,
        isActive: true,
      });
    }
    animalProfiles.push({ animal, origin });
  }

  const semenOptions = [
    ['Jersey', 'JS-2083-011'],
    ['Holstein', 'HS-2083-012'],
    ['Murrah', 'MR-2083-013'],
    ['Gir', 'GR-2083-014'],
    ['Sahiwal', 'SW-2083-015'],
  ];
  for (let i = 0; i < 18; i += 1) {
    const farmer = farmerProfiles[i % farmerProfiles.length];
    const { animal, origin } = animalProfiles[i % animalProfiles.length];
    const provider = providerProfiles[i % providerProfiles.length];
    const [semenBreed, semenBatchNumber] = semenOptions[i % semenOptions.length];
    const serviceId = `AI-PHD-SAMPLE-${String(i + 1).padStart(3, '0')}`;
    if (await AIService.findOne({ serviceId })) continue;

    await AIService.create({
      serviceId,
      farmerId: farmer._id,
      farmerName: farmer.fullName,
      farmerPhone: farmer.mobileNumber,
      farmerAddress: farmer.address,
      farmerWard: farmer.wardNumber,
      animalId: animal._id,
      animalType: animal.animalType,
      animalTagNumber: animal.tagNumber,
      animalBreed: animal.breed,
      animalAgeLactation: animal.age,
      animalColor: animal.color,
      animalOrigin: origin,
      attemptCount: (i % 3) + 1,
      pregnancyCheckDate: i % 4 === 0 ? new Date(Date.UTC(2026, 11, 4 + (i % 10))) : null,
      pregnancyResult: i % 4 === 0 ? (i % 8 === 0 ? 'Positive' : 'Negative') : '',
      serviceDate: new Date(Date.UTC(2026, 10, 18 + (i % 12))),
      probableRepeatDate: i % 5 === 0 ? new Date(Date.UTC(2026, 11, 10 + (i % 15))) : null,
      calvingDate: i % 9 === 0 ? new Date(Date.UTC(2027, 7, 10 + (i % 15))) : null,
      providerId: provider._id,
      providerName: provider.fullName,
      semenBreed,
      semenBatchNumber,
      serviceLocation: farmer.address,
      serviceCharge: 150,
      remarks: i % 4 === 0 ? 'कृषकलाई गर्भ परिक्षण मिति जानकारी गराइएको।' : 'सेवा सफल।',
      status: i % 7 === 0 ? 'Follow-up Required' : 'Completed',
      createdBy: provider.userId,
      updatedBy: provider.userId,
    });
  }

  await mongoose.disconnect();
  console.log('[Seed] Added 5 AI service providers, 10 farmers, 10 animals and 18 AI service records.');
  process.exit(0);
};

seed().catch((error) => {
  console.error('[Seed] Failed:', error);
  process.exit(1);
});
