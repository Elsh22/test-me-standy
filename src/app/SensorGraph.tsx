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
  ResponsiveContainer
} from 'recharts';
import type { SensorData, SensorGraphProps } from '../types/sensor';

const SensorGraph: React.FC<SensorGraphProps> = ({
  data,
  isRecording,
  windowSize = 200,
  weightKey = 'weight',
  avgWeightKey = 'avgWeight',
  title,
  yLabel = 'Weight (lbs)',
  lineColor = '#2563eb',
  avgLineColor = '#16a34a',
}) => {
  if (!data || data.length === 0) {
    return (
      <div className="w-full h-80 p-6">
        <h2 className="text-lg font-semibold mb-4">
          {title ?? (isRecording ? 'Recording in Progress...' : 'Sensor Readings')}
        </h2>
        <div className="w-full h-full flex items-center justify-center">
          <p className="text-gray-500">
            {isRecording ? 'Waiting for sensor data...' : 'No data available'}
          </p>
        </div>
      </div>
    );
  }

  const { displayData, yDomain, xDomain, dataStats } = useMemo(() => {
    const displayData = isRecording ? data.slice(-windowSize) : data;

    const normalizedData = displayData.map(point => ({
      ...point,
      timestamp: parseFloat(point.timestamp as string),
    }));

    const weights      = normalizedData.map(d => (d[weightKey]    as number) || 0);
    const avgWeights   = normalizedData.map(d => (d[avgWeightKey] as number) || 0);
    const maxWeight    = Math.max(...weights, ...avgWeights);
    const minWeight    = Math.min(...weights, ...avgWeights);
    const padding      = Math.max((maxWeight - minWeight) * 0.1, 0.1);

    const yDomain: [number, number] = [
      Math.floor((minWeight - padding) * 10) / 10,
      Math.ceil((maxWeight  + padding) * 10) / 10,
    ];

    let xDomain: [number | string, number | string];
    if (isRecording && normalizedData.length > 1) {
      const lastTs = normalizedData[normalizedData.length - 1].timestamp as number;
      xDomain = [Math.max(0, lastTs - 10), lastTs + 0.5];
    } else {
      xDomain = ['dataMin', 'dataMax'];
    }

    const dataStats = {
      points: normalizedData.length,
      maxWeight: maxWeight.toFixed(2),
      minWeight: minWeight.toFixed(2),
    };

    return { displayData: normalizedData, yDomain, xDomain, dataStats };
  }, [data, isRecording, windowSize, weightKey, avgWeightKey]);

  const graphTitle = title ?? (isRecording ? 'Live Sensor Data' : 'Recorded Data Analysis');

  return (
    <div className="w-full h-80 p-6">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">{graphTitle}</h2>
        <div className="text-sm bg-gray-100 px-3 py-1 rounded-md">
          {isRecording
            ? `Last ${Math.min(windowSize, data.length)} pts | Max: ${dataStats.maxWeight}`
            : `${data.length} pts | Max: ${dataStats.maxWeight}`}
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
                value: yLabel,
                angle: -90,
                position: 'insideLeft',
                style: { textAnchor: 'middle' },
              }}
            />
            <Tooltip
              formatter={(value: number, name: string) => [
                `${value.toFixed(2)} lbs`,
                name,
              ]}
              labelFormatter={(label: number) => `Time: ${label.toFixed(3)}s`}
            />
            <Legend />
            <Line
              type="monotone"
              dataKey={weightKey as string}
              name="Current"
              stroke={lineColor}
              dot={false}
              isAnimationActive={false}
              connectNulls
            />
            <Line
              type="monotone"
              dataKey={avgWeightKey as string}
              name="Average"
              stroke={avgLineColor}
              dot={false}
              isAnimationActive={false}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default SensorGraph;