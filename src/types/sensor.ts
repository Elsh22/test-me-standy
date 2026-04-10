// src/types/sensor.ts
export interface SensorData {
  timestamp: string;
  // Horizontal load cell (LoadCellCode)
  weight: number;
  avgWeight: number;
  // Z-axis load cells (Zaxisloadcells25lbs)
  zLoad0: number;
  avgZLoad0: number;
  zLoad1: number;
  avgZLoad1: number;
  // Pressure sensor
  psi: number;
  avgPsi: number;
  // Thermocouples — hot tip temp (°C)
  temp1: number;
  temp2: number;
  temp3: number;
  // Cold junction (ambient board temp) for each
  coldJunction1: number;
  coldJunction2: number;
  coldJunction3: number;
  currentTime?: string;
}

export interface SensorStatsProps {
  data: SensorData[];
  currentWeight: number;
  avgWeight: number;
  currentZLoad0: number;
  currentZLoad1: number;
  currentPsi: number;
  avgPsi: number;
  currentTemp1: number;
  currentTemp2: number;
  currentTemp3: number;
  isRecording: boolean;
}

export interface StatCardProps {
  title: string;
  value: number;
  unit?: string;
}

export interface SensorGraphProps {
  data: SensorData[];
  isRecording: boolean;
  windowSize?: number;
  weightKey?: keyof SensorData;
  avgWeightKey?: keyof SensorData;
  title?: string;
  yLabel?: string;
  lineColor?: string;
  avgLineColor?: string;
}

export interface SensorControlsProps {
  isConnected: boolean;
  isRecording: boolean;
  onConnect: () => Promise<void>;
  onTare: () => Promise<void>;
  onTareZ0: () => Promise<void>;
  onTareZ1: () => Promise<void>;
  onCalibrate: () => Promise<void>;
  onCalibrateZ0: () => Promise<void>;
  onCalibrateZ1: () => Promise<void>;
  onToggleRecording: () => void;
  onExport: () => void;
  hasData: boolean;
}