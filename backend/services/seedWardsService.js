import SystemSetting from '../models/SystemSetting.js';
import Ward from '../models/Ward.js';

const PHIDIM_WARDS = [
  { wardNumber: 1, wardName: 'Ward 1 - Phidim Bazaar', officeLocation: 'Phidim Chowk', lat: 27.1436, lng: 87.7676 },
  { wardNumber: 2, wardName: 'Ward 2 - Oden', officeLocation: 'Oden Center', lat: 27.1522, lng: 87.7568 },
  { wardNumber: 3, wardName: 'Ward 3 - Lalikharka', officeLocation: 'Lalikharka Bazaar', lat: 27.1294, lng: 87.7812 },
  { wardNumber: 4, wardName: 'Ward 4 - Thakle', officeLocation: 'Thakle Danda', lat: 27.1365, lng: 87.7495 },
  { wardNumber: 5, wardName: 'Ward 5 - Chokmagu', officeLocation: 'Chokmagu Office', lat: 27.1632, lng: 87.7724 },
  { wardNumber: 6, wardName: 'Ward 6 - Siwa', officeLocation: 'Siwa Kendra', lat: 27.1755, lng: 87.7601 },
  { wardNumber: 7, wardName: 'Ward 7 - Ranitar', officeLocation: 'Ranitar Bazaar', lat: 27.1188, lng: 87.7924 },
  { wardNumber: 8, wardName: 'Ward 8 - Iwa', officeLocation: 'Iwa Ward Office', lat: 27.1498, lng: 87.7985 },
  { wardNumber: 9, wardName: 'Ward 9 - Lungrupa', officeLocation: 'Lungrupa Center', lat: 27.1812, lng: 87.7422 },
  { wardNumber: 10, wardName: 'Ward 10 - Yangnam', officeLocation: 'Yangnam Bazaar', lat: 27.1614, lng: 87.8102 },
  { wardNumber: 11, wardName: 'Ward 11 - Nangin', officeLocation: 'Nangin Center', lat: 27.1932, lng: 87.7894 },
  { wardNumber: 12, wardName: 'Ward 12 - Nagin', officeLocation: 'Nagin Bazaar', lat: 27.1845, lng: 87.8165 },
  { wardNumber: 13, wardName: 'Ward 13 - Lungrupa East', officeLocation: 'Salleri', lat: 27.1684, lng: 87.7288 },
  { wardNumber: 14, wardName: 'Ward 14 - Phakphok Border', officeLocation: 'Jorsalle', lat: 27.1082, lng: 87.7741 },
];

export const ensureInitialWardsAndSettings = async () => {
  try {
    const wardCount = await Ward.countDocuments();
    if (wardCount === 0) {
      await Ward.insertMany(
        PHIDIM_WARDS.map((w) => ({
          wardNumber: w.wardNumber,
          wardName: w.wardName,
          officeLocation: w.officeLocation,
          coordinates: { lat: w.lat, lng: w.lng },
          isActive: true,
        }))
      );
      console.log('[Seed] Initialized 14 wards for Phidim Municipality');
    }

    const settingExists = await SystemSetting.findOne({ key: 'global' });
    if (!settingExists) {
      await SystemSetting.create({ key: 'global' });
      console.log('[Seed] Initialized default municipal system settings');
    }
  } catch (error) {
    console.error('[Seed] Ward/Settings initialization error:', error.message);
  }
};
