"use client"
import React, { useMemo, useEffect, useState } from 'react';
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
import type { SensorData } from '../types/sensor';

interface TemperatureGraphProps {
  data: SensorData[];
  isRecording: boolean;
  windowSize?: number;
}

const TemperatureGraph: React.FC<TemperatureGraphProps> = ({
  data,
  isRecording,
  windowSize = 200,
}) => {
  const [maxTemp, setMaxTemp] = useState(0);

  // Track overall max for the reference line
  useEffect(() => {
    if (!data || data.length === 0) return;
    const allTemps = data.flatMap(d => [d.temp1, d.temp2, d.temp3]).filter(v => v > 0);
    if (allTemps.length > 0) setMaxTemp(Math.max(...allTemps));
  }, [data]);

  const { displayData, yDomain, xDomain } = useMemo(() => {
    if (!data || data.length === 0)
      return { displayData: [], yDomain: [0, 100] as [number, number], xDomain: ['dataMin', 'dataMax'] as [string, string] };

    const raw = isRecording ? data.slice(-windowSize) : data;
    const displayData = raw.map(d => ({
      ...d,
      timestamp: parseFloat(d.timestamp as string),
    }));

    const allTemps = displayData.flatMap(d => [d.temp1, d.temp2, d.temp3]).filter(v => v > 0);
    const hi  = allTemps.length > 0 ? Math.max(...allTemps) : 100;
    const lo  = allTemps.length > 0 ? Math.min(...allTemps) : 0;
    const pad = Math.max((hi - lo) * 0.1, 5);
    const yDomain: [number, number] = [Math.max(0, Math.floor(lo - pad)), Math.ceil(hi + pad)];

    let xDomain: [number | string, number | string];
    if (isRecording && displayData.length > 1) {
      const last = displayData[displayData.length - 1].timestamp as number;
      xDomain = [Math.max(0, last - 30), last + 1]; // 30-second window (temp changes slowly)
    } else {
      xDomain = ['dataMin', 'dataMax'];
    }

    return { displayData, yDomain, xDomain };
  }, [data, isRecording, windowSize]);

  if (!data || data.length === 0 || displayData.length === 0) {
    return (
      <div className="w-full h-80 p-6">
        <h2 className="text-lg font-semibold mb-4">Temperature Readings</h2>
        <div className="w-full h-full flex items-center justify-center">
          <p className="text-gray-500">
            {isRecording ? 'Waiting for thermocouple data...' : 'No temperature data available'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-80 p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Temperature (3× MCP9600 K-Type)</h2>
        <div className="text-sm bg-gray-100 px-3 py-1 rounded-md">
          {isRecording
            ? `Last ${Math.min(windowSize, data.length)} pts`
            : `${data.length} pts`}
          {maxTemp > 0 && ` · Peak ${maxTemp.toFixed(1)} °C`}
        </div>
      </div>

      <div className="w-full h-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={displayData} margin={{ top: 10, right: 30, left: 20, bottom: 20 }}>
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
              formatter={(value: number, name: string) => [`${value.toFixed(2)} °C`, name]}
              labelFormatter={(label: number) => `Time: ${label.toFixed(3)}s`}
            />
            <Legend />

            {/* Peak reference line */}
            {maxTemp > 0 && (
              <ReferenceLine
                y={maxTemp}
                stroke="#f97316"
                strokeDasharray="4 4"
                label={{ value: `Peak: ${maxTemp.toFixed(1)} °C`, position: 'insideBottomRight', fontSize: 11 }}
              />
            )}

            <Line type="monotone" dataKey="temp1" name="Sensor 1 (Hot)"
              stroke="#ef4444" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
            <Line type="monotone" dataKey="temp2" name="Sensor 2 (Hot)"
              stroke="#f97316" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />
            <Line type="monotone" dataKey="temp3" name="Sensor 3 (Hot)"
              stroke="#eab308" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls />

            {/* Cold junctions as dashed lines */}
            <Line type="monotone" dataKey="coldJunction1" name="Sensor 1 (Ambient)"
              stroke="#ef4444" strokeWidth={1} strokeDasharray="4 4" dot={false} isAnimationActive={false} connectNulls />
            <Line type="monotone" dataKey="coldJunction2" name="Sensor 2 (Ambient)"
              stroke="#f97316" strokeWidth={1} strokeDasharray="4 4" dot={false} isAnimationActive={false} connectNulls />
            <Line type="monotone" dataKey="coldJunction3" name="Sensor 3 (Ambient)"
              stroke="#eab308" strokeWidth={1} strokeDasharray="4 4" dot={false} isAnimationActive={false} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default TemperatureGraph;