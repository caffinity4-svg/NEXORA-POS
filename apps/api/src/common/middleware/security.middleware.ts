import { Request, Response, NextFunction } from "express";

/**
 * Enterprise HTTP Security Headers Middleware
 * Protects against XSS, clickjacking, MIME-sniffing, and SSL downgrade attacks.
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  // Prevent MIME-type sniffing
  res.setHeader("X-Content-Type-Options", "nosniff");
  
  // Prevent clickjacking by disallowing framing
  res.setHeader("X-Frame-Options", "DENY");
  
  // Legacy XSS filter activation
  res.setHeader("X-XSS-Protection", "1; mode=block");
  
  // Control referrer information sent in HTTP requests
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  
  // Enforce HTTPS
  res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  
  // Content Security Policy
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' ws: wss: http: https:; frame-ancestors 'none';"
  );

  // Disable client caching on sensitive API endpoints
  if (req.path.startsWith("/api/v1/auth") || req.path.startsWith("/api/v1/payments") || req.path.startsWith("/api/v1/accounting")) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
  }

  // Hide server tech stack
  res.removeHeader("X-Powered-By");
  
  next();
}
