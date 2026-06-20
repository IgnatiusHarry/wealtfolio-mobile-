// lib/secureClient.js — Client-side helper for secure write operations
// Uses /api/write endpoint which requires access code

const ACCESS_CODE_KEY = 'dashboard_access_code';

/**
 * Get stored access code from localStorage
 */
export function getAccessCode() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_CODE_KEY);
}

/**
 * Set access code in localStorage
 */
export function setAccessCode(code) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ACCESS_CODE_KEY, code);
}

/**
 * Clear access code from localStorage
 */
export function clearAccessCode() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACCESS_CODE_KEY);
}

/**
 * Secure write operation (insert, update, delete, upsert)
 * @param {string} action - 'insert' | 'update' | 'delete' | 'upsert'
 * @param {string} table - Table name
 * @param {object} data - Data to write
 * @param {number|string} id - Record ID (required for update/delete)
 * @returns {Promise<{success: boolean, data?: object, error?: string}>}
 */
export async function secureWrite(action, table, data = {}, id = null) {
  const accessCode = getAccessCode();
  
  try {
    const response = await fetch('/api/write', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, table, data, id, accessCode }),
    });

    const result = await response.json();
    
    if (!response.ok) {
      return { success: false, error: result.error || 'Write failed' };
    }

    return { success: true, data: result.data };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Insert a new record
 */
export async function insertRecord(table, data) {
  return secureWrite('insert', table, data);
}

/**
 * Update an existing record
 */
export async function updateRecord(table, id, data) {
  return secureWrite('update', table, data, id);
}

/**
 * Delete a record
 */
export async function deleteRecord(table, id) {
  return secureWrite('delete', table, {}, id);
}

/**
 * Upsert (insert or update) a record
 */
export async function upsertRecord(table, data, id = null) {
  return secureWrite('upsert', table, data, id);
}

// Convenience methods for common tables
export const transactions = {
  insert: (data) => insertRecord('transactions', data),
  update: (id, data) => updateRecord('transactions', id, data),
  delete: (id) => deleteRecord('transactions', id),
};

export const accounts = {
  insert: (data) => insertRecord('accounts', data),
  update: (id, data) => updateRecord('accounts', id, data),
  delete: (id) => deleteRecord('accounts', id),
};

export const goals = {
  insert: (data) => insertRecord('goals', data),
  update: (id, data) => updateRecord('goals', id, data),
  delete: (id) => deleteRecord('goals', id),
};

export const portfolio = {
  insert: (data) => insertRecord('portfolio', data),
  update: (id, data) => updateRecord('portfolio', id, data),
  delete: (id) => deleteRecord('portfolio', id),
};
