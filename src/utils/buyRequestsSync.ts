import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { BuyRequest, MarketAdCategory } from '../types';
import { getTodayISO } from './storage';

const COLLECTION = 'buyRequests';
const VALID_CATEGORIES: MarketAdCategory[] = ['nattu-kodi', 'punju', 'pillalu', 'gudlu'];

function clampStr(value: string, max: number, fallback = ''): string {
  const s = (value || fallback).trim();
  return s.slice(0, max);
}

function clampNum(value: number, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function sanitizeIndianPhone(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '').slice(-10);
  return /^[6-9][0-9]{9}$/.test(digits) ? digits : '';
}

export function mapDocToBuyRequest(id: string, data: DocumentData): BuyRequest {
  const category = VALID_CATEGORIES.includes(data.category as MarketAdCategory)
    ? (data.category as MarketAdCategory)
    : 'nattu-kodi';
  const status = data.status === 'fulfilled' ? 'fulfilled' : 'open';
  return {
    id,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : '',
    ownerName: typeof data.ownerName === 'string' ? data.ownerName : 'Farmer',
    ownerPhone: typeof data.ownerPhone === 'string' ? data.ownerPhone : '',
    category,
    quantity: Number(data.quantity) || 1,
    budgetPerUnit: Number(data.budgetPerUnit) || 0,
    village: typeof data.village === 'string' ? data.village : '',
    note: typeof data.note === 'string' ? data.note : '',
    status,
    createdAtDate:
      typeof data.createdAtDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.createdAtDate)
        ? data.createdAtDate
        : getTodayISO(),
  };
}

export interface CreateBuyRequestInput {
  ownerUid: string;
  ownerName: string;
  ownerPhone: string;
  category: MarketAdCategory;
  quantity: number;
  budgetPerUnit: number;
  village: string;
  note: string;
}

export async function createBuyRequestInCloud(input: CreateBuyRequestInput): Promise<string> {
  const cleanPhone = sanitizeIndianPhone(input.ownerPhone);
  if (!cleanPhone) {
    throw new Error('INVALID_PHONE');
  }
  const requestId = `br_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `${COLLECTION}/${requestId}`;
  const payload = {
    ownerUid: clampStr(input.ownerUid, 128),
    ownerName: clampStr(input.ownerName, 60, 'Farmer'),
    ownerPhone: cleanPhone,
    category: VALID_CATEGORIES.includes(input.category) ? input.category : 'nattu-kodi',
    quantity: clampNum(input.quantity, 1, 10000, 1),
    budgetPerUnit: clampNum(input.budgetPerUnit, 0, 1000000, 0),
    village: clampStr(input.village, 80, 'Warangal'),
    note: clampStr(input.note, 300, ''),
    status: 'open' as const,
    createdAtDate: getTodayISO(),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, COLLECTION, requestId), payload);
    return requestId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    throw err;
  }
}

export async function markBuyRequestFulfilledInCloud(req: BuyRequest): Promise<void> {
  const path = `${COLLECTION}/${req.id}`;
  try {
    await updateDoc(doc(db, COLLECTION, req.id), {
      status: 'fulfilled',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
    throw err;
  }
}

export async function deleteBuyRequestFromCloud(requestId: string): Promise<void> {
  const path = `${COLLECTION}/${requestId}`;
  try {
    await deleteDoc(doc(db, COLLECTION, requestId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
    throw err;
  }
}
