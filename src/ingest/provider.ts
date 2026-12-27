export type Stats = Record<string, number>;
export interface Provider {
  id: string;
  name: string;
  capabilities: string[];
  requiredEnv: string[];
  attribution: string;
  terms: string;
  sync(): Promise<Stats>;
}
