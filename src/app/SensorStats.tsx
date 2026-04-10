"use client"
import React, { useEffect, useState } from 'react';
import type { SensorStatsProps, StatCardProps } from '../types/sensor';

const StatCard: React.FC<StatCardProps> = ({ title, value, unit = '' }) => (
  <div className="bg-white rounded-xl p-4 shadow-lg hover:shadow-xl transition-shadow">
    <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider">{title}</h3>
    <p className="mt-2 text-2xl font-bold text-gray-900">
      {typeof value === 'number' ? value.toFixed(2) : '0.00'}
      {unit && <span className="text-base font-semibold text-gray-500 ml-1">{unit}</span>}
    </p>
  </div>
);

const SensorStats: React.FC<SensorStatsProps> = ({
  data = [],
  currentWeight,
  avgWeight,
  currentZLoad0,
  currentZLoad1,
  currentPsi,
  avgPsi,
  currentTemp1,
  currentTemp2,
  currentTemp3,
  isRecording,
}) => {
  const [stats, setStats] = useState({
    maxWeight:  0,
    maxZLoad0:  0,
    maxZLoad1:  0,
    maxPsi:     0,
    maxTemp1:   0,
    maxTemp2:   0,
    maxTemp3:   0,
    duration:   0,
  });

  // Reset on recording start
  useEffect(() => {
    if (isRecording) {
      setStats({
        maxWeight:  currentWeight,
        maxZLoad0:  currentZLoad0,
        maxZLoad1:  currentZLoad1,
        maxPsi:     currentPsi,
        maxTemp1:   currentTemp1,
        maxTemp2:   currentTemp2,
        maxTemp3:   currentTemp3,
        duration:   0,
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRecording]);

  // Update maxima during recording
  useEffect(() => {
    if (!isRecording) return;
    setStats(prev => ({
      ...prev,
      maxWeight:  Math.max(prev.maxWeight,  currentWeight  || 0),
      maxZLoad0:  Math.max(prev.maxZLoad0,  currentZLoad0  || 0),
      maxZLoad1:  Math.max(prev.maxZLoad1,  currentZLoad1  || 0),
      maxPsi:     Math.max(prev.maxPsi,     currentPsi     || 0),
      maxTemp1:   Math.max(prev.maxTemp1,   currentTemp1   || 0),
      maxTemp2:   Math.max(prev.maxTemp2,   currentTemp2   || 0),
      maxTemp3:   Math.max(prev.maxTemp3,   currentTemp3   || 0),
    }));
  }, [currentWeight, currentZLoad0, currentZLoad1, currentPsi, currentTemp1, currentTemp2, currentTemp3, isRecording]);

  // Update duration
  const dataLength = data?.length ?? 0;
  useEffect(() => {
    if (!isRecording || dataLength === 0) return;
    const lastTimestamp = parseFloat(data[dataLength - 1].timestamp);
    setStats(prev => ({ ...prev, duration: lastTimestamp }));
  }, [dataLength, isRecording]);

  const safe = (v: number) =>
    typeof v === 'number' && !isNaN(v) ? v : 0;

  return (
    <div className="space-y-3">
      {/* Row 1 — Live load + pressure */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Horiz. Load Cell"  value={safe(currentWeight)} unit="lbs" />
        <StatCard title="Z-Axis Cell 0"     value={safe(currentZLoad0)} unit="lbs" />
        <StatCard title="Z-Axis Cell 1"     value={safe(currentZLoad1)} unit="lbs" />
        <StatCard title="Current PSI"       value={safe(currentPsi)}    unit="PSIG" />
      </div>

      {/* Row 2 — Live temperatures */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard title="Sensor 1 Temp"  value={safe(currentTemp1)} unit="°C" />
        <StatCard title="Sensor 2 Temp"  value={safe(currentTemp2)} unit="°C" />
        <StatCard title="Sensor 3 Temp"  value={safe(currentTemp3)} unit="°C" />
      </div>

      {/* Row 3 — Peaks + duration */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Peak Horiz."    value={stats.maxWeight}  unit="lbs" />
        <StatCard title="Peak Z-Cell 0"  value={stats.maxZLoad0}  unit="lbs" />
        <StatCard title="Peak Z-Cell 1"  value={stats.maxZLoad1}  unit="lbs" />
        <StatCard title="Peak PSI"       value={stats.maxPsi}     unit="PSIG" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Peak Temp 1"  value={stats.maxTemp1}   unit="°C" />
        <StatCard title="Peak Temp 2"  value={stats.maxTemp2}   unit="°C" />
        <StatCard title="Peak Temp 3"  value={stats.maxTemp3}   unit="°C" />
        <StatCard title="Duration"     value={stats.duration}   unit="s" />
      </div>
    </div>
  );
};

export default SensorStats;