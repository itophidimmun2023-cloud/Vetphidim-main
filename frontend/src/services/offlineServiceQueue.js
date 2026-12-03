const DATABASE_NAME = 'phidim-ai-offline';
const STORE_NAME = 'service-submissions';
let databasePromise;

const openDatabase = () => {
  if (!globalThis.indexedDB) {
    return Promise.reject(new Error('Offline storage is not available in this browser.'));
  }

  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore(STORE_NAME, { keyPath: 'token' });
        store.createIndex('ownerUserId', 'ownerUserId', { unique: false });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Unable to open offline storage.'));
      request.onblocked = () => reject(new Error('Offline storage is blocked by another open app tab.'));
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }

  return databasePromise;
};

const withStore = async (mode, run) => {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    let result;

    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error || new Error('Offline storage transaction failed.'));
    transaction.onabort = () => reject(transaction.error || new Error('Offline storage transaction was aborted.'));

    try {
      run(
        store,
        (value) => {
          result = value;
        },
        reject
      );
    } catch (error) {
      transaction.abort();
      reject(error);
    }
  });
};

export const listOfflineServiceSubmissions = async (ownerUserId) => {
  if (!ownerUserId) return [];

  return withStore('readonly', (store, setResult, reject) => {
    const request = store.index('ownerUserId').getAll(ownerUserId);
    request.onsuccess = () => setResult(request.result || []);
    request.onerror = () => reject(request.error || new Error('Unable to read offline service records.'));
  });
};

export const saveOfflineServiceSubmission = (submission) =>
  withStore('readwrite', (store, setResult, reject) => {
    const request = store.put(submission);
    request.onsuccess = () => setResult(request.result);
    request.onerror = () => reject(request.error || new Error('Unable to save the offline service record.'));
  });

export const updateOfflineServiceSubmission = (token, updates) =>
  withStore('readwrite', (store, setResult, reject) => {
    const request = store.get(token);
    request.onsuccess = () => {
      if (!request.result) {
        setResult(null);
        return;
      }

      const updateRequest = store.put({ ...request.result, ...updates });
      updateRequest.onsuccess = () => setResult(updateRequest.result);
      updateRequest.onerror = () =>
        reject(updateRequest.error || new Error('Unable to update the offline service record.'));
    };
    request.onerror = () => reject(request.error || new Error('Unable to read the offline service record.'));
  });

export const removeOfflineServiceSubmission = (token) =>
  withStore('readwrite', (store, setResult, reject) => {
    const request = store.delete(token);
    request.onsuccess = () => setResult(true);
    request.onerror = () => reject(request.error || new Error('Unable to remove the offline service record.'));
  });

export const createServiceFormData = ({ fields, attachment, attachmentName }) => {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => formData.append(key, String(value ?? '')));
  if (attachment) {
    formData.append('attachment', attachment, attachmentName || attachment.name || 'attachment');
  }
  return formData;
};
