import React, { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, CameraOff, AlertCircle } from 'lucide-react'

export function QrScannerWidget({ onScan, regionId = 'gpl-qr-reader' }) {
  const scannerRef = useRef(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [cameras, setCameras] = useState([])
  const [selectedCam, setSelectedCam] = useState('')

  const stopScanner = async () => {
    try {
      if (scannerRef.current && scannerRef.current.isScanning) {
        await scannerRef.current.stop()
      }
      scannerRef.current?.clear()
    } catch {
      // ignore stop errors
    } finally {
      setRunning(false)
    }
  }

  const startScanner = async (camIdOverride) => {
    setError('')
    try {
      await stopScanner()
      const devices = await Html5Qrcode.getCameras()
      if (!devices || devices.length === 0) {
        setError('No camera detected on this device. You can still type or paste the Book ID below.')
        return
      }
      setCameras(devices)
      // Prefer rear camera on phones
      const backCam = devices.find((d) => /back|rear|environment/i.test(d.label))
      const camId = camIdOverride || selectedCam || backCam?.id || devices[0].id
      setSelectedCam(camId)

      const qr = new Html5Qrcode(regionId)
      scannerRef.current = qr

      await qr.start(
        camId,
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          onScan(decodedText)
          stopScanner()
        },
        () => {}
      )
      setRunning(true)
    } catch (err) {
      setError(
        err?.message ||
          'Could not access camera. Please allow camera permission in your browser, or use manual Book ID entry.'
      )
      setRunning(false)
    }
  }

  useEffect(() => {
    return () => {
      stopScanner()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border-2 border-dashed border-emeraldgp-700/40 bg-stone-900 min-h-[260px] flex items-center justify-center">
        <div id={regionId} className="w-full" />
        {!running && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-stone-900/90 text-white">
            <div className="w-14 h-14 rounded-2xl bg-emeraldgp-800/80 flex items-center justify-center mb-3">
              <Camera className="w-7 h-7 text-emerald-300" />
            </div>
            <p className="font-bold text-sm">Mobile Camera / Webcam QR Scanner</p>
            <p className="text-xs text-stone-300 max-w-xs mt-1">
              Click “Start Camera Scan” and hold the book’s QR code inside the frame.
            </p>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!running ? (
          <button type="button" onClick={() => startScanner()} className="btn-primary flex-1">
            <Camera className="w-4 h-4" /> Start Camera Scan
          </button>
        ) : (
          <button type="button" onClick={stopScanner} className="btn-danger flex-1">
            <CameraOff className="w-4 h-4" /> Stop Camera
          </button>
        )}

        {cameras.length > 1 && (
          <select
            value={selectedCam}
            onChange={(e) => {
              setSelectedCam(e.target.value)
              if (running) startScanner(e.target.value)
            }}
            className="input-field w-auto min-w-[160px]"
          >
            {cameras.map((c, idx) => (
              <option key={c.id} value={c.id}>
                {c.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        )}
      </div>
    </div>
  )
}
