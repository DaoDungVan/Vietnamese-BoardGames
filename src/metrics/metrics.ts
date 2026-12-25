// Số liệu cho Prometheus. Chỉ bật khi METRICS=on: trên VPS, Nginx chỉ cho
// Prometheus đọc /metrics; nơi không có Nginx đứng trước thì để tắt.
import type { NextFunction, Request, Response } from 'express';
import { collectDefaultMetrics, Gauge, Histogram, Registry } from 'prom-client';

export const metricsEnabled = (): boolean =>
  process.env.METRICS?.trim().toLowerCase() === 'on';

export const registry = new Registry();

const requests = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Thời gian xử lý request HTTP',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
  registers: [registry],
});

let processMetrics = false;

export function measureRequests(): (req: Request, res: Response, next: NextFunction) => void {
  if (!processMetrics) {
    collectDefaultMetrics({ register: registry });
    processMetrics = true;
  }
  return (req, res, next) => {
    const stop = requests.startTimer();
    res.on('finish', () => {
      // Dùng mẫu đường dẫn (/api/calls/:id), không dùng địa chỉ thật, để nhãn không phình ra.
      const route = (req.route as { path?: string } | undefined)?.path ?? 'other';
      stop({ method: req.method, route, status: res.statusCode });
    });
    next();
  };
}

// Số phòng và số người đang nối mạng, đọc lúc Prometheus hỏi.
export function watchRooms(stats: () => { rooms: number; players: number }): void {
  const gauge = (name: string, help: string, read: () => number): void => {
    registry.removeSingleMetric(name);
    new Gauge({
      name,
      help,
      registers: [registry],
      collect() {
        this.set(read());
      },
    });
  };
  gauge('loto_rooms', 'Số phòng đang mở', () => stats().rooms);
  gauge('loto_players_connected', 'Số người đang nối vào phòng', () => stats().players);
}
