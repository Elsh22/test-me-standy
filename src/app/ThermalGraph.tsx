"use client"
import React, { useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';

export interface ThermalDataPoint {
  timestamp: number;
  sensor1Hot: number;
  sensor2Hot: number;
  sensor3Hot: number;
  sensor1Cold?: number;
  sensor2Cold?: number;
  sensor3Cold?: number;
}

interface ThermalGraphProps {
  data: ThermalDataPoint[];
  isRecording: boolean;
  showColdJunction?: boolean;
  windowSize?: number;
}

const SENSOR_COLORS = {
  sensor1: '#f97316', // orange
  sensor2: '#ef4444', // red
  sensor3: '#eab308', // amber
  cold: '#94a3b8',    // slate for cold junctions
};

const ThermalGraph: React.FC<ThermalGraphProps> = ({
  data,
  isRecording,
  showColdJunction = false,
  windowSize = 200,
}) => {
  const { displayData, yDomain, xDomain, hasData } = useMemo(() => {
    if (!data || data.length === 0) {
      return { displayData: [], yDomain: [0, 100] as [number, number], xDomain: ['dataMin', 'dataMax'] as [string, string], hasData: false };
    }

    const raw = isRecording ? data.slice(-windowSize) : data;

    const allTemps = raw.flatMap(d => [
      d.sensor1Hot, d.sensor2Hot, d.sensor3Hot,
      ...(showColdJunction ? [d.sensor1Cold ?? 0, d.sensor2Cold ?? 0, d.sensor3Cold ?? 0] : [])
    ]).filter(v => v > 0);

    const minT = allTemps.length > 0 ? Math.min(...allTemps) : 0;
    const maxT = allTemps.length > 0 ? Math.max(...allTemps) : 100;
    const pad = Math.max((maxT - minT) * 0.1, 5);

    const yDomain: [number, number] = [
      Math.max(0, Math.floor(minT - pad)),
      Math.ceil(maxT + pad),
    ];

    let xDomain: [number | string, number | string];
    if (isRecording && raw.length > 1) {
      const last = raw[raw.length - 1].timestamp;
      xDomain = [Math.max(0, last - 30), last + 1]; // show last 30s
    } else {
      xDomain = ['dataMin', 'dataMax'];
    }

    return { displayData: raw, yDomain, xDomain, hasData: allTemps.length > 0 };
  }, [data, isRecording, windowSize, showColdJunction]);

  if (!hasData) {
    return (
      <div className="w-full h-96 p-6 flex flex-col items-center justify-center">
        <p className="text-gray-500">
          {isRecording ? 'Waiting for thermal data...' : 'No thermal data available'}
        </p>
        <p className="text-sm text-gray-400 mt-1">
          {data.length > 0 ? `${data.length} points received, no valid temperatures yet.` : 'Connect sensors and start recording.'}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full h-96 p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold">
          {isRecording ? 'Live Temperature Data' : 'Temperature Analysis'}
        </h2>
        <div className="text-sm bg-gray-100 rounded-md px-3 py-1">
          {isRecording ? `Last ${Math.min(windowSize, data.length)} points` : `${data.length} points`}
        </div>
      </div>

      <div className="w-full h-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={displayData}
            margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="timestamp"
              type="number"
              domain={xDomain}
              allowDataOverflow={isRecording}
              tickFormatter={(v: number) => v.toFixed(1)}
              label={{ value: 'Time (s)', position: 'bottom' }}
            />
            <YAxis
              domain={yDomain}
              label={{
                value: 'Temperature (°C)',
                angle: -90,
                position: 'insideLeft',
                style: { textAnchor: 'middle' },
              }}
            />
            <Tooltip
              formatter={(value: number, name: string) => [
                `${value.toFixed(2)} °C`,
                name,
              ]}
              labelFormatter={(label: number) => `Time: ${label.toFixed(3)}s`}
            />
            <Legend />

            <Line type="monotone" dataKey="sensor1Hot" name="Sensor 1 (Hot)" stroke={SENSOR_COLORS.sensor1} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
            <Line type="monotone" dataKey="sensor2Hot" name="Sensor 2 (Hot)" stroke={SENSOR_COLORS.sensor2} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
            <Line type="monotone" dataKey="sensor3Hot" name="Sensor 3 (Hot)" stroke={SENSOR_COLORS.sensor3} strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />

            {showColdJunction && (
              <>
                <Line type="monotone" dataKey="sensor1Cold" name="Sensor 1 (Cold)" stroke={SENSOR_COLORS.sensor1} strokeWidth={1} strokeDasharray="4 4" dot={false} isAnimationActive={false} connectNulls />
                <Line type="monotone" dataKey="sensor2Cold" name="Sensor 2 (Cold)" stroke={SENSOR_COLORS.sensor2} strokeWidth={1} strokeDasharray="4 4" dot={false} isAnimationActive={false} connectNulls />
                <Line type="monotone" dataKey="sensor3Cold" name="Sensor 3 (Cold)" stroke={SENSOR_COLORS.sensor3} strokeWidth={1} strokeDasharray="4 4" dot={false} isAnimationActive={false} connectNulls />
              </>
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default ThermalGraph;