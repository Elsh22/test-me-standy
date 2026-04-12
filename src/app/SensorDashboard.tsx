"use client"
import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { SensorData } from '../types/sensor';
import SensorControls from './SensorControls';
import SensorStats from './SensorStats';
import SensorGraph from './SensorGraph';
import PsiGraph from './PsiGraph';
import TemperatureGraph from './Temperaturegraph';

const LiveSensorDashboard = () => {
  const [serialData, setSerialData]     = useState<SensorData[]>([]);
  const [isRecording, setIsRecording]   = useState(false);
  const [isConnected, setIsConnected]   = useState(false);
  const [error, setError]               = useState('');
  const [port, setPort]                 = useState<SerialPort | null>(null);
  const [elapsedTime, setElapsedTime]   = useState(0);

  // ── Raw serial log (for the debug monitor) ───────────────────────────────
  const [rawLog, setRawLog]         = useState<string[]>([]);
  const rawLogRef                   = useRef<string[]>([]);
  const RAW_LOG_SIZE                = 40;

  // ── Horizontal load cell ──────────────────────────────────────────────────
  const [currentWeight, setCurrentWeight] = useState(0);
  const [avgWeight,     setAvgWeight]     = useState(0);
  const currentWeightRef = useRef(0);
  const avgWeightRef     = useRef(0);

  // ── Z-axis load cells ─────────────────────────────────────────────────────
  const [currentZLoad0, setCurrentZLoad0] = useState(0);
  const [avgZLoad0,     setAvgZLoad0]     = useState(0);
  const [currentZLoad1, setCurrentZLoad1] = useState(0);
  const [avgZLoad1,     setAvgZLoad1]     = useState(0);
  const zLoad0Ref    = useRef(0);
  const avgZLoad0Ref = useRef(0);
  const zLoad1Ref    = useRef(0);
  const avgZLoad1Ref = useRef(0);

  // ── Pressure sensor ───────────────────────────────────────────────────────
  const [currentPsi, setCurrentPsi] = useState(0);
  const [avgPsi,     setAvgPsi]     = useState(0);
  const currentPsiRef  = useRef(0);
  const avgPsiRef      = useRef(0);
  const psiReadingsRef = useRef<number[]>([]);
  const PSI_WINDOW_SIZE = 10;

  // ── Thermocouples ─────────────────────────────────────────────────────────
  const [currentTemp1, setCurrentTemp1]   = useState(0);
  const [currentTemp2, setCurrentTemp2]   = useState(0);
  const [currentTemp3, setCurrentTemp3]   = useState(0);
  const [coldJunction1, setColdJunction1] = useState(0);
  const [coldJunction2, setColdJunction2] = useState(0);
  const [coldJunction3, setColdJunction3] = useState(0);
  const temp1Ref = useRef(0);
  const temp2Ref = useRef(0);
  const temp3Ref = useRef(0);
  const cold1Ref = useRef(0);
  const cold2Ref = useRef(0);
  const cold3Ref = useRef(0);

  // ── Recording ─────────────────────────────────────────────────────────────
  const startTimeRef     = useRef<number | null>(null);
  const recordedDataRef  = useRef<SensorData[]>([]);
  const timeIntervalRef  = useRef<NodeJS.Timeout | null>(null);
  const reconnectTimeout = useRef<NodeJS.Timeout | null>(null);

  // ── Tab ───────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<'force' | 'pressure' | 'temperature' | 'both'>('both');

  // ── PSI average ───────────────────────────────────────────────────────────
  const calculateAvgPsi = useCallback((newPsi: number) => {
    psiReadingsRef.current.push(newPsi);
    if (psiReadingsRef.current.length > PSI_WINDOW_SIZE)
      psiReadingsRef.current.shift();
    const avg = psiReadingsRef.current.reduce((a, v) => a + v, 0) / psiReadingsRef.current.length;
    setAvgPsi(avg);
    avgPsiRef.current = avg;
    return avg;
  }, []);

  // ── Parse incoming serial lines ───────────────────────────────────────────
  // useCallback + stable refs means this function never goes stale inside the
  // startReading loop, even across React re-renders.
  const processSerialLine = useCallback((line: string) => {

    // ── Append to raw monitor ─────────────────────────────────────────────
    rawLogRef.current = [line, ...rawLogRef.current].slice(0, RAW_LOG_SIZE);

    // ── Horizontal load cell (LoadCellCode.ino — unchanged) ───────────────
    // Format:  "Current Weight: 1.23"
    if (line.includes('Current Weight:')) {
      const m = line.match(/Current Weight:\s*([\d.-]+)/i);
      if (m) {
        const v = parseFloat(m[1]);
        if (!isNaN(v)) { setCurrentWeight(v); currentWeightRef.current = v; }
      }
    }
    // Format:  "\tAvgWeight: 1.22"
    if (line.includes('AvgWeight:')) {
      const m = line.match(/AvgWeight:\s*([\d.-]+)/i);
      if (m) {
        const v = parseFloat(m[1]);
        if (!isNaN(v)) { setAvgWeight(v); avgWeightRef.current = v; }
      }
    }

    // ── Z-axis load cells (Zaxisloadcells25lbs.ino) ───────────────────────
    // Format:  "ZL0:1.23:1.20"   or   "ZL1:4.56:4.50"
    // Also accepts legacy format with spaces/pipes for backwards compatibility.
    const zMatch =
      line.match(/^ZL([01]):([\d.-]+):([\d.-]+)/) ||           // new clean format
      line.match(/ZLoad([01]):\s*Raw:\s*([\d.-]+).*?Avg:\s*([\d.-]+)/i); // old format
    if (zMatch) {
      const idx = parseInt(zMatch[1]);
      const raw = parseFloat(zMatch[2]);
      const avg = parseFloat(zMatch[3]);
      if (!isNaN(raw) && !isNaN(avg)) {
        if (idx === 0) {
          setCurrentZLoad0(raw); zLoad0Ref.current = raw;
          setAvgZLoad0(avg);     avgZLoad0Ref.current = avg;
        } else {
          setCurrentZLoad1(raw); zLoad1Ref.current = raw;
          setAvgZLoad1(avg);     avgZLoad1Ref.current = avg;
        }
      }
    }

    // ── Thermocouples (temperature.ino) ───────────────────────────────────
    // Format:  "Sensor 1  Hot: 25.50 C  |  Cold junction: 23.10 C"
    const tempMatch = line.match(/Sensor\s+(\d+)\s+Hot:\s*([\d.-]+)\s*C.*Cold junction:\s*([\d.-]+)\s*C/i);
    if (tempMatch) {
      const idx  = parseInt(tempMatch[1]);
      const hot  = parseFloat(tempMatch[2]);
      const cold = parseFloat(tempMatch[3]);
      if (!isNaN(hot) && !isNaN(cold)) {
        if (idx === 1) { setCurrentTemp1(hot); temp1Ref.current = hot; setColdJunction1(cold); cold1Ref.current = cold; }
        if (idx === 2) { setCurrentTemp2(hot); temp2Ref.current = hot; setColdJunction2(cold); cold2Ref.current = cold; }
        if (idx === 3) { setCurrentTemp3(hot); temp3Ref.current = hot; setColdJunction3(cold); cold3Ref.current = cold; }
      }
    }

    // ── Pressure sensor ───────────────────────────────────────────────────
    // Format A (direct): "Psi: 12.34"
    if (line.includes('Psi:')) {
      const m = line.match(/Psi:\s*([\d.-]+)/i);
      if (m) {
        const v = parseFloat(m[1]);
        if (!isNaN(v)) { setCurrentPsi(v); currentPsiRef.current = v; calculateAvgPsi(v); }
      }
    }
    // Format B (derived from current): "Current: 4.12"
    // Note: only match lines that start with "Current:" not "Current Weight:"
    else if (/^\s*Current:\s*/i.test(line)) {
      const m = line.match(/Current:\s*([\d.-]+)/i);
      if (m) {
        const current = parseFloat(m[1]);
        if (!isNaN(current)) {
          const psi = Math.max(0, (62.50 * current) - 255);
          setCurrentPsi(psi); currentPsiRef.current = psi;
          calculateAvgPsi(psi);
        }
      }
    }
  }, [calculateAvgPsi]);

  // ── Keep a ref to processSerialLine that is always current ───────────────
  // startReading runs in an infinite async loop and captures its closure
  // at call time. Storing the parser in a ref and calling processSerialLineRef.current()
  // inside the loop guarantees we always invoke the latest version of the
  // parser even after React re-renders update it.
  const processSerialLineRef = useRef(processSerialLine);
  useEffect(() => {
    processSerialLineRef.current = processSerialLine;
  }, [processSerialLine]);

  // ── Sync raw log to state at 4 Hz (enough to read, not enough to thrash) ─
  useEffect(() => {
    const id = setInterval(() => {
      setRawLog([...rawLogRef.current]);
    }, 250);
    return () => clearInterval(id);
  }, []);

  // ── Recording interval ────────────────────────────────────────────────────
  useEffect(() => {
    if (timeIntervalRef.current) {
      clearInterval(timeIntervalRef.current);
      timeIntervalRef.current = null;
    }

    if (isConnected && isRecording && startTimeRef.current) {
      let tick = 0;
      timeIntervalRef.current = setInterval(() => {
        const t = (Date.now() - startTimeRef.current!) / 1000;
        tick++;

        const point: SensorData = {
          timestamp:     t.toFixed(3),
          currentTime:   t.toFixed(3),
          weight:        currentWeightRef.current,
          avgWeight:     avgWeightRef.current,
          zLoad0:        zLoad0Ref.current,
          avgZLoad0:     avgZLoad0Ref.current,
          zLoad1:        zLoad1Ref.current,
          avgZLoad1:     avgZLoad1Ref.current,
          psi:           currentPsiRef.current,
          avgPsi:        avgPsiRef.current,
          temp1:         temp1Ref.current,
          temp2:         temp2Ref.current,
          temp3:         temp3Ref.current,
          coldJunction1: cold1Ref.current,
          coldJunction2: cold2Ref.current,
          coldJunction3: cold3Ref.current,
        };

        recordedDataRef.current.push(point);

        if (tick % 5 === 0) {
          setElapsedTime(t);
          setSerialData([...recordedDataRef.current]);
        }
      }, 20);
    }

    return () => {
      if (timeIntervalRef.current) clearInterval(timeIntervalRef.current);
    };
  }, [isConnected, isRecording]);

  // ── Serial connection ─────────────────────────────────────────────────────
  const handlePortConnection = async () => {
    try {
      const selectedPort = await navigator.serial.requestPort();
      await selectedPort.open({ baudRate: 115200 });
      setPort(selectedPort);
      setIsConnected(true);
      setError('');
      startReading(selectedPort);
    } catch (err) {
      setError('Failed to connect: ' + (err as Error).message);
      setIsConnected(false);
    }
  };

  const startReading = async (selectedPort: SerialPort) => {
    if (!selectedPort.readable) { setError('Port not readable'); return; }
    const reader = selectedPort.readable.getReader();
    let buffer = '';
    let retries = 0;

    try {
      while (true) {
        try {
          const { value, done } = await reader.read();
          if (done) break;
          retries = 0;
          buffer += new TextDecoder().decode(value);
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            const trimmed = line.trim();
            if (trimmed) {
              // Always call via ref so we never use a stale closure
              processSerialLineRef.current(trimmed);
            }
          }
        } catch (readErr: any) {
          if (readErr.name === 'BreakError') {
            await new Promise(r => setTimeout(r, 1000));
            continue;
          }
          if (readErr.name === 'FramingError' && retries < 3) {
            retries++;
            await new Promise(r => setTimeout(r, 500));
            continue;
          }
          throw readErr;
        }
      }
    } catch (err: any) {
      setError(`Read error: ${err.name}: ${err.message}`);
      setIsConnected(false);
      try { reader.releaseLock(); } catch (_) {}
      reconnectTimeout.current = setTimeout(() => {
        setPort(null);
        handlePortConnection();
      }, 3000);
      return;
    } finally {
      reader.releaseLock();
    }
  };

  const sendCommand = async (cmd: string) => {
    if (!port?.writable) return;
    const writer = port.writable.getWriter();
    try { await writer.write(new TextEncoder().encode(cmd)); }
    catch (err) { setError('Command failed: ' + (err as Error).message); }
    finally { writer.releaseLock(); }
  };

  // ── Commands ──────────────────────────────────────────────────────────────
  const handleTare        = () => sendCommand('t\n');
  const handleTareZ0      = () => sendCommand('t0\n');
  const handleTareZ1      = () => sendCommand('t1\n');
  const handleCalibrate   = () => sendCommand('c\n');
  const handleCalibrateZ0 = () => sendCommand('c0\n');
  const handleCalibrateZ1 = () => sendCommand('c1\n');

  // ── Recording toggle ──────────────────────────────────────────────────────
  const handleToggleRecording = () => {
    if (!isRecording) {
      startTimeRef.current = Date.now();
      recordedDataRef.current = [];
      setSerialData([]);
      setElapsedTime(0);
    } else {
      if (recordedDataRef.current.length > 0)
        setSerialData([...recordedDataRef.current]);
      startTimeRef.current = null;
      setElapsedTime(0);
    }
    setIsRecording(r => !r);
  };

  // ── Export ────────────────────────────────────────────────────────────────
  const handleExport = () => {
    if (recordedDataRef.current.length === 0) { setError('No data to export'); return; }
    const ts = new Date().toISOString().replace(/[:.]/g, '-');

    const makeBlob = (rows: string[]) =>
      new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });

    const download = (blob: Blob, name: string) => {
      const url  = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = name; link.style.display = 'none';
      document.body.appendChild(link); link.click();
      setTimeout(() => { document.body.removeChild(link); URL.revokeObjectURL(url); }, 200);
    };

    // Force / all load cells CSV
    const forceRows = [
      'Time (s),Horiz Weight (lbs),Horiz Avg (lbs),Z-Cell0 (lbs),Z-Cell0 Avg (lbs),Z-Cell1 (lbs),Z-Cell1 Avg (lbs)',
      ...recordedDataRef.current.map(r =>
        [
          parseFloat(r.timestamp).toFixed(3),
          r.weight.toFixed(4),
          r.avgWeight.toFixed(4),
          r.zLoad0.toFixed(4),
          r.avgZLoad0.toFixed(4),
          r.zLoad1.toFixed(4),
          r.avgZLoad1.toFixed(4),
        ].join(',')
      ),
    ];
    download(makeBlob(forceRows), `force_data_${ts}.csv`);

    // Pressure CSV
    setTimeout(() => {
      const psiRows = [
        'Time (s),Pressure (PSIG),Avg Pressure (PSIG)',
        ...recordedDataRef.current.map(r =>
          `${parseFloat(r.timestamp).toFixed(3)},${r.psi.toFixed(3)},${r.avgPsi.toFixed(3)}`
        ),
      ];
      download(makeBlob(psiRows), `pressure_data_${ts}.csv`);
    }, 100);

    // Temperature CSV
    setTimeout(() => {
      const tempRows = [
        'Time (s),Sensor1 Hot (C),Sensor1 Ambient (C),Sensor2 Hot (C),Sensor2 Ambient (C),Sensor3 Hot (C),Sensor3 Ambient (C)',
        ...recordedDataRef.current.map(r =>
          [
            parseFloat(r.timestamp).toFixed(3),
            r.temp1.toFixed(2),
            r.coldJunction1.toFixed(2),
            r.temp2.toFixed(2),
            r.coldJunction2.toFixed(2),
            r.temp3.toFixed(2),
            r.coldJunction3.toFixed(2),
          ].join(',')
        ),
      ];
      download(makeBlob(tempRows), `temperature_data_${ts}.csv`);
    }, 200);
  };

  // ── Cleanup ───────────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (reconnectTimeout.current) clearTimeout(reconnectTimeout.current);
      if (port) {
        port.readable?.cancel().catch(() => {});
        port.writable?.abort().catch(() => {});
      }
    };
  }, [port]);

  const formatTime = (s: number) => {
    const m   = Math.floor(s / 60);
    const sec = (s % 60).toFixed(1);
    return `${m.toString().padStart(2, '0')}:${sec.padStart(4, '0')}`;
  };

  const tabStyle = (active: boolean) =>
    `px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
      active ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
    }`;

  // ── Classify lines for the monitor color coding ───────────────────────────
  const lineColor = (line: string) => {
    if (/^ZL[01]:/i.test(line))             return 'text-purple-400'; // Z-axis
    if (/Current Weight:/i.test(line))       return 'text-blue-400';  // horizontal
    if (/AvgWeight:/i.test(line))            return 'text-blue-300';
    if (/Psi:|Current:/i.test(line))         return 'text-red-400';   // pressure
    if (/Sensor\s+\d+\s+Hot:/i.test(line))  return 'text-yellow-400'; // temperature
    return 'text-gray-400';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex justify-between items-center bg-white p-6 rounded-xl shadow-lg">
          <h1 className="text-3xl font-bold text-gray-900">Sensor Dashboard</h1>
          <div className="text-xl font-semibold text-gray-600">{formatTime(elapsedTime)}</div>
        </div>

        {/* Stats */}
        <SensorStats
          data={serialData}
          currentWeight={currentWeight}
          avgWeight={avgWeight}
          currentZLoad0={currentZLoad0}
          currentZLoad1={currentZLoad1}
          currentPsi={currentPsi}
          avgPsi={avgPsi}
          currentTemp1={currentTemp1}
          currentTemp2={currentTemp2}
          currentTemp3={currentTemp3}
          isRecording={isRecording}
        />

        {/* Controls */}
        <SensorControls
          isConnected={isConnected}
          isRecording={isRecording}
          onConnect={handlePortConnection}
          onTare={handleTare}
          onTareZ0={handleTareZ0}
          onTareZ1={handleTareZ1}
          onCalibrate={handleCalibrate}
          onCalibrateZ0={handleCalibrateZ0}
          onCalibrateZ1={handleCalibrateZ1}
          onToggleRecording={handleToggleRecording}
          onExport={handleExport}
          hasData={!isRecording && recordedDataRef.current.length > 0}
        />

        {/* ── Raw Serial Monitor ─────────────────────────────────────────── */}
        {/* This panel lets you verify what data is actually arriving from    */}
        {/* the XBee receiver. Color key:                                     */}
        {/*   blue   = horizontal load cell                                   */}
        {/*   purple = Z-axis load cells                                      */}
        {/*   red    = pressure                                                */}
        {/*   yellow = temperature                                             */}
        <details className="bg-gray-900 rounded-xl shadow-lg">
          <summary className="text-gray-300 font-mono text-sm p-4 cursor-pointer select-none">
            📡 Raw Serial Monitor — {rawLog.length} lines
            <span className="ml-4 text-xs text-gray-500">
              blue=horiz · purple=Z-axis · red=pressure · yellow=temp
            </span>
          </summary>
          <div className="px-4 pb-4 h-48 overflow-y-auto font-mono text-xs space-y-0.5">
            {rawLog.length === 0 ? (
              <p className="text-gray-600 italic">No data yet — connect to a sensor.</p>
            ) : (
              rawLog.map((line, i) => (
                <div key={i} className={lineColor(line)}>{line}</div>
              ))
            )}
          </div>
        </details>

        {/* Graphs */}
        <div className="bg-white p-4 rounded-xl shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-800">Data Visualization</h2>
            <div className="flex space-x-2">
              <button className={tabStyle(activeTab === 'force')}       onClick={() => setActiveTab('force')}>Force Only</button>
              <button className={tabStyle(activeTab === 'pressure')}    onClick={() => setActiveTab('pressure')}>Pressure Only</button>
              <button className={tabStyle(activeTab === 'temperature')} onClick={() => setActiveTab('temperature')}>Temperature Only</button>
              <button className={tabStyle(activeTab === 'both')}        onClick={() => setActiveTab('both')}>All</button>
            </div>
          </div>

          <div className="space-y-4">
            {(activeTab === 'force' || activeTab === 'both') && (
              <>
                <div className="bg-white border border-gray-100 rounded-xl shadow overflow-hidden">
                  <SensorGraph
                    data={serialData} isRecording={isRecording}
                    weightKey="weight" avgWeightKey="avgWeight"
                    title="Horizontal Load Cell"
                    yLabel="Weight (lbs)" lineColor="#2563eb" avgLineColor="#16a34a"
                  />
                </div>
                <div className="bg-white border border-gray-100 rounded-xl shadow overflow-hidden">
                  <SensorGraph
                    data={serialData} isRecording={isRecording}
                    weightKey="zLoad0" avgWeightKey="avgZLoad0"
                    title="Z-Axis Load Cell 0"
                    yLabel="Weight (lbs)" lineColor="#9333ea" avgLineColor="#c084fc"
                  />
                </div>
                <div className="bg-white border border-gray-100 rounded-xl shadow overflow-hidden">
                  <SensorGraph
                    data={serialData} isRecording={isRecording}
                    weightKey="zLoad1" avgWeightKey="avgZLoad1"
                    title="Z-Axis Load Cell 1"
                    yLabel="Weight (lbs)" lineColor="#dc2626" avgLineColor="#f87171"
                  />
                </div>
              </>
            )}

            {(activeTab === 'pressure' || activeTab === 'both') && (
              <div className="bg-white border border-gray-100 rounded-xl shadow overflow-hidden">
                <PsiGraph data={serialData} isRecording={isRecording} />
              </div>
            )}

            {(activeTab === 'temperature' || activeTab === 'both') && (
              <div className="bg-white border border-gray-100 rounded-xl shadow overflow-hidden">
                <TemperatureGraph data={serialData} isRecording={isRecording} />
              </div>
            )}
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 rounded-lg">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Export notice */}
        {!isRecording && recordedDataRef.current.length > 0 && (
          <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded-lg">
            <p className="text-sm text-blue-700">
              <span className="font-medium">Export Info:</span> Three CSV files will download — force (all 3 load cells), pressure, and temperature.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default LiveSensorDashboard;