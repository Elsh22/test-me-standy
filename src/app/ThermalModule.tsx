"use client"
import React, { useState, useEffect } from 'react';

export interface ThermalSensorReading {
  hot: number;
  cold: number;
}

export interface ThermalData {
  sensor1: ThermalSensorReading;
  sensor2: ThermalSensorReading;
  sensor3: ThermalSensorReading;
  timestamp?: string;
}

interface ThermalModuleProps {
  serialLine?: string;
  onDataUpdate: (data: ThermalData) => void;
  isConnected: boolean;
}

const defaultReading: ThermalSensorReading = { hot: 0, cold: 0 };

const ThermalModule: React.FC<ThermalModuleProps> = ({
  serialLine,
  onDataUpdate,
  isConnected,
}) => {
  const [readings, setReadings] = useState<ThermalData>({
    sensor1: { ...defaultReading },
    sensor2: { ...defaultReading },
    sensor3: { ...defaultReading },
  });

  const processSerialLine = (line: string) => {
    // Format: "Sensor 1  Hot: 25.50 C  |  Cold junction: 23.75 C"
    const match = line.match(
      /Sensor\s+(\d)\s+Hot:\s*([\d.-]+)\s*C\s*\|\s*Cold junction:\s*([\d.-]+)\s*C/i
    );
    if (!match) return;

    const sensorNum = parseInt(match[1]);
    const hot = parseFloat(match[2]);
    const cold = parseFloat(match[3]);

    if (isNaN(hot) || isNaN(cold)) return;

    setReadings(prev => {
      const next = { ...prev };
      if (sensorNum === 1) next.sensor1 = { hot, cold };
      else if (sensorNum === 2) next.sensor2 = { hot, cold };
      else if (sensorNum === 3) next.sensor3 = { hot, cold };
      onDataUpdate(next);
      return next;
    });
  };

  useEffect(() => {
    if (serialLine) processSerialLine(serialLine);
  }, [serialLine]);

  const sensors = [
    { label: 'Sensor 1', data: readings.sensor1, color: 'orange' },
    { label: 'Sensor 2', data: readings.sensor2, color: 'red' },
    { label: 'Sensor 3', data: readings.sensor3, color: 'yellow' },
  ] as const;

  const colorMap = {
    orange: {
      bg: 'bg-orange-50',
      border: 'border-orange-200',
      label: 'text-orange-700',
      hot: 'text-orange-600',
      badge: 'bg-orange-100 text-orange-700',
    },
    red: {
      bg: 'bg-red-50',
      border: 'border-red-200',
      label: 'text-red-700',
      hot: 'text-red-600',
      badge: 'bg-red-100 text-red-700',
    },
    yellow: {
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      label: 'text-amber-700',
      hot: 'text-amber-600',
      badge: 'bg-amber-100 text-amber-700',
    },
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {sensors.map(({ label, data, color }) => {
        const c = colorMap[color];
        return (
          <div
            key={label}
            className={`${c.bg} border ${c.border} rounded-xl p-5 shadow-sm`}
          >
            <div className="flex items-center justify-between mb-3">
              <span className={`font-semibold ${c.label}`}>{label}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${c.badge}`}>
                K-Type
              </span>
            </div>

            <div className="space-y-2">
              {/* Hot junction */}
              <div className="flex items-end justify-between">
                <span className="text-xs text-gray-500 uppercase tracking-wide">
                  Thermocouple
                </span>
                <span className={`text-2xl font-bold tabular-nums ${c.hot}`}>
                  {data.hot.toFixed(1)}
                  <span className="text-sm font-medium ml-1">°C</span>
                </span>
              </div>

              {/* Fahrenheit */}
              <div className="flex items-end justify-between">
                <span className="text-xs text-gray-400"></span>
                <span className="text-sm text-gray-500 tabular-nums">
                  {((data.hot * 9) / 5 + 32).toFixed(1)} °F
                </span>
              </div>

              <div className="border-t border-gray-200 my-2" />

              {/* Cold junction */}
              <div className="flex items-end justify-between">
                <span className="text-xs text-gray-500 uppercase tracking-wide">
                  Cold Junction
                </span>
                <span className="text-base font-medium text-gray-700 tabular-nums">
                  {data.cold.toFixed(1)} °C
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ThermalModule;