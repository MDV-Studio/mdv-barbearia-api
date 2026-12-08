import type { PosOperatingMode } from '../enums';

export interface ExternalPosTerminal {
  externalTerminalId: string;
  serialNumber?: string;
  model?: string;
  operatingMode?: PosOperatingMode;
}
