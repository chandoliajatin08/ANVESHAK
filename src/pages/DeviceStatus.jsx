import React, { useState } from 'react';
import {
  Cpu,
  RefreshCw,
  Terminal,
  Server,
} from 'lucide-react';
import { useTelemetry } from '../context/TelemetryContext';
import { Badge } from '../components/common/Badge';
import { StatusIndicator } from '../components/common/StatusIndicator';
import { Esp32BoardPinout } from '../components/visualizers/Esp32BoardPinout';
import { formatTimestamp } from '../utils/formatters';
import { getDeviceDiagnostics } from '../utils/deviceDiagnostics';

export const DeviceStatus = () => {
  const { latestPacket, deviceStatus } = useTelemetry();

  const esp32 = latestPacket?.esp32;
  const devStatus = deviceStatus || { status: 'Waiting for Data', displayLabel: 'Waiting for Data' };
  const isOnline = devStatus.status === 'Device Online';

  const [diagnosticLogs, setDiagnosticLogs] = useState([
    '[INFO] Telemetry diagnostics ready.',
    '[INFO] Checks inspect packet fields only; they do not probe I2C or GPIO hardware.',
  ]);

  const runTelemetryCheck = () => {
    const diagnostics = getDeviceDiagnostics(latestPacket, devStatus);
    const timestamp = formatTimestamp(new Date());
    setDiagnosticLogs([
      `[${timestamp}] Software telemetry availability check`,
      `[DEVICE] ${diagnostics.device}`,
      `[MQ-2] ${diagnostics.gas}`,
      `[MPU6050] ${diagnostics.motion}`,
      `[OLED] ${diagnostics.display} (no display acknowledgement in telemetry)`,
      `[SOS GPIO] ${diagnostics.sosButton} (button health is not reported in telemetry)`,
      '[INFO] No physical hardware self-test or bus probe was performed.',
    ]);
  };

  const getRssiQuality = (rssi) => {
    if (typeof rssi !== 'number' || !Number.isFinite(rssi)) return { label: 'Not reported', color: 'slate' };
    if (rssi >= -60) return { label: 'Excellent', color: 'emerald' };
    if (rssi >= -75) return { label: 'Good', color: 'cyan' };
    return { label: 'Fair / Weak', color: 'amber' };
  };

  const rssiQuality = getRssiQuality(esp32?.rssi);
  const hasChipTemp = typeof esp32?.chipTemp === 'number' && Number.isFinite(esp32.chipTemp);
  const hasRssi = typeof esp32?.rssi === 'number' && Number.isFinite(esp32.rssi);
  const hasFreeHeap = typeof esp32?.freeHeap === 'number' && Number.isFinite(esp32.freeHeap);
  const hasUptime = typeof esp32?.uptimeSeconds === 'number' && Number.isFinite(esp32.uptimeSeconds);
  const diagnosticState = getDeviceDiagnostics(latestPacket, devStatus);
  const badgeVariant = (status) => status === 'DATA RECEIVED'
    ? 'clean'
    : status === 'NO READING' || status === 'DEVICE NOT ONLINE'
      ? 'warning'
      : 'outline';

  return (
    <div className="space-y-6">
      
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl lg:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <span>Device Diagnostics & Hardware Health</span>
            <Badge variant={isOnline ? 'clean' : 'outline'} size="sm">
              {devStatus.displayLabel}
            </Badge>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Device heartbeat and reported telemetry. Missing fields are shown as unavailable, not treated as proof of hardware failure.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={runTelemetryCheck}
            disabled={!latestPacket}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 shadow-sm transition-colors disabled:opacity-50"
          >
            <RefreshCw className="w-3.5 h-3.5 text-cyan-600" />
            <span>Check Telemetry</span>
          </button>
        </div>
      </div>

      {/* Main Hardware Status Hero Card */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-cyan-50 border border-cyan-200 text-cyan-600 shadow-sm">
              <Cpu className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900">Main Monitoring Device (ESP32-WROOM-32D)</h2>
                <StatusIndicator
                  status={isOnline ? 'online' : 'offline'}
                  label={isOnline ? 'CONNECTED' : devStatus.displayLabel.toUpperCase()}
                />
              </div>
              <div className="text-xs text-slate-500 font-mono mt-0.5">
                MAC: {isOnline ? esp32?.macAddress : '00:00:00:00:00:00'} • IP: {isOnline ? esp32?.ipAddress : '0.0.0.0'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs">
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">SYSTEM UPTIME</span>
              <span className="text-slate-800 font-bold">
                {isOnline && hasUptime ? `${Math.floor(esp32.uptimeSeconds / 60)} min ${esp32.uptimeSeconds % 60}s` : '--'}
              </span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block text-[10px]">MCU CORE TEMP</span>
              <span className="text-cyan-700 font-bold">
                {isOnline && hasChipTemp ? `${esp32.chipTemp} °C` : '--'}
              </span>
            </div>
          </div>
        </div>

        {/* Telemetry Metrics Quad */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-500 block text-[10px]">WIFI RSSI STRENGTH</span>
            <span className="text-base font-bold text-emerald-700">
              {isOnline && hasRssi ? `${esp32.rssi} dBm` : '--'}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">{rssiQuality.label} • 2.4GHz</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-500 block text-[10px]">FREE HEAP SRAM</span>
            <span className="text-base font-bold text-amber-700">
              {isOnline && hasFreeHeap ? `${Math.round(esp32.freeHeap / 1024)} KB` : '--'}
            </span>
            <span className="text-[10px] text-slate-500 block mt-0.5">Reported by firmware when available</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-500 block text-[10px]">SPI FLASH MEMORY</span>
            <span className="text-base font-bold text-slate-800">--</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">Not included in telemetry</span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <span className="text-slate-500 block text-[10px]">CPU CORE CLOCK</span>
            <span className="text-base font-bold text-cyan-700">--</span>
            <span className="text-[10px] text-slate-500 block mt-0.5">Not included in telemetry</span>
          </div>
        </div>
      </div>

      {/* Hardware Pinout Visualizer */}
      <Esp32BoardPinout esp32={esp32} isSimulated={false} />

      {/* Peripheral Diagnostic Table & Diagnostic Terminal */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        
        {/* Table of Subsystems */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
            <Server className="w-4 h-4 text-cyan-600" />
            <h3 className="text-sm font-bold text-slate-900">Sensor Telemetry & Peripheral Reporting</h3>
          </div>

          <div className="space-y-2.5 font-mono text-xs">
            {/* MQ-2 Gas */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-800">Gas & Smoke Sensor (MQ-2)</div>
                <div className="text-[11px] text-slate-500">GPIO 34 • status based on the latest raw ADC / ppm fields</div>
              </div>
              <Badge variant={badgeVariant(diagnosticState.gas)} size="xs">
                {diagnosticState.gas}
              </Badge>
            </div>

            {/* MPU-6050 Motion */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-800">Motion Sensor (MPU-6050)</div>
                <div className="text-[11px] text-slate-500">I2C 0x68 • requires all three acceleration axes</div>
              </div>
              <Badge variant={badgeVariant(diagnosticState.motion)} size="xs">
                {diagnosticState.motion}
              </Badge>
            </div>

            {/* SSD1306 OLED */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-800">Display Screen (SSD1306)</div>
                <div className="text-[11px] text-slate-500">I2C 0x3C • firmware does not report display acknowledgements</div>
              </div>
              <Badge variant="outline" size="xs">
                {diagnosticState.display}
              </Badge>
            </div>

            {/* SOS Pushbutton */}
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
              <div>
                <div className="font-bold text-slate-800">Emergency SOS Button</div>
                <div className="text-[11px] text-slate-500">GPIO 04 • button electrical health is not included in telemetry</div>
              </div>
              <Badge variant="outline" size="xs">
                {diagnosticState.sosButton}
              </Badge>
            </div>
          </div>
        </div>

        {/* Live Diagnostics Console Log */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 mb-3">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-cyan-600" />
                <h3 className="text-sm font-bold text-slate-900">Telemetry Diagnostics (Software Only)</h3>
              </div>
              <span className="text-[10px] font-mono text-slate-500">Latest packet</span>
            </div>

            <div className="h-60 rounded-lg bg-slate-900 border border-slate-800 p-3 font-mono text-[11px] text-cyan-300/90 overflow-y-auto space-y-1 select-text shadow-inner">
              {diagnosticLogs.map((log, i) => (
                <div key={i} className="leading-relaxed">
                  <span className="text-slate-500 mr-2">$</span>
                  {log}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500">
            This check validates fields received by the dashboard only. It cannot verify I2C devices, GPIO wiring, or physical sensor operation.
          </div>
        </div>

      </div>

    </div>
  );
};
