import { BoundingBox } from './spans';

export interface FieldValue<T> {
  value: T | null;
  raw?: string;
  confidence: number;
  source?: BoundingBox & { page: number };
  evidence: string[];
}
