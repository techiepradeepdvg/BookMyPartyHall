"use client";

import React, { useEffect, useRef, useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";

export interface MapMarker {
  id: string;
  name: string;
  area: string;
  city: string;
  latitude: number;
  longitude: number;
  priceLabel?: string;
  slug?: string;
}

interface OsmMapProps {
  markers: MapMarker[];
  height?: string;
  zoom?: number;
  selectable?: boolean;
  onSelectCoords?: (lat: number, lng: number) => void;
}

declare global {
  interface Window {
    L?: {
      map: (el: HTMLElement, opts?: Record<string, unknown>) => {
        setView: (coords: [number, number], zoom: number) => void;
        on: (ev: string, cb: (e: { latlng: { lat: number; lng: number } }) => void) => void;
        remove: () => void;
      };
      tileLayer: (url: string, opts?: Record<string, unknown>) => { addTo: (m: unknown) => void };
      marker: (coords: [number, number]) => {
        addTo: (m: unknown) => {
          bindPopup: (html: string) => void;
        };
      };
      divIcon: (opts: Record<string, unknown>) => unknown;
    };
  }
}

export function OsmMap({
  markers,
  height = "360px",
  zoom = 12,
  selectable = false,
  onSelectCoords,
}: OsmMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [leafletFailed, setLeafletFailed] = useState(false);

  const primary = markers[0] || {
    latitude: 12.9716,
    longitude: 77.5946,
    name: "Bengaluru",
    area: "City Center",
    city: "Bengaluru",
  };

  useEffect(() => {
    let mapInstance: { remove: () => void } | null = null;
    let cancelled = false;

    async function loadLeaflet() {
      try {
        if (!document.getElementById("leaflet-css")) {
          const link = document.createElement("link");
          link.id = "leaflet-css";
          link.rel = "stylesheet";
          link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
          document.head.appendChild(link);
        }

        if (!window.L) {
          await new Promise<void>((resolve, reject) => {
            const existing = document.getElementById("leaflet-js") as HTMLScriptElement | null;
            if (existing) {
              existing.addEventListener("load", () => resolve());
              existing.addEventListener("error", () => reject(new Error("Leaflet load error")));
              return;
            }
            const script = document.createElement("script");
            script.id = "leaflet-js";
            script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Leaflet failed"));
            document.body.appendChild(script);
          });
        }

        if (cancelled || !containerRef.current || !window.L) return;

        const L = window.L;
        const map = L.map(containerRef.current);
        map.setView([primary.latitude, primary.longitude], markers.length > 1 ? 5 : zoom);
        mapInstance = map;

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
        }).addTo(map);

        for (const m of markers) {
          const popupHtml = `
            <div style="font-family:sans-serif;min-width:160px">
              <strong style="font-size:13px">${m.name}</strong><br/>
              <span style="color:#52525b;font-size:12px">${m.area}, ${m.city}</span>
              ${m.priceLabel ? `<div style="margin-top:4px;font-weight:700;color:#c81e4a">${m.priceLabel}</div>` : ""}
              ${m.slug ? `<a href="/halls/${m.slug}" style="display:inline-block;margin-top:6px;color:#1d4ed8;font-size:12px;font-weight:600">View Venue →</a>` : ""}
            </div>`;
          L.marker([m.latitude, m.longitude]).addTo(map).bindPopup(popupHtml);
        }

        if (selectable && onSelectCoords) {
          map.on("click", (e) => {
            onSelectCoords(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
          });
        }
      } catch {
        if (!cancelled) setLeafletFailed(true);
      }
    }

    loadLeaflet();
    return () => {
      cancelled = true;
      if (mapInstance) {
        try {
          mapInstance.remove();
        } catch {
          // ignore
        }
      }
    };
  }, [markers, primary.latitude, primary.longitude, zoom, selectable, onSelectCoords]);

  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${primary.latitude},${primary.longitude}`;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
      {!leafletFailed ? (
        <div ref={containerRef} style={{ height }} className="w-full z-0" />
      ) : (
        <div style={{ height }} className="flex flex-col items-center justify-center p-6 text-center bg-zinc-50">
          <MapPin className="h-8 w-8 text-rose-600 mb-2" />
          <p className="font-semibold text-zinc-900">{primary.name}</p>
          <p className="text-sm text-zinc-600 mb-3">
            {primary.area}, {primary.city} ({primary.latitude.toFixed(4)}, {primary.longitude.toFixed(4)})
          </p>
          <a
            href={gmapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700"
          >
            Open in Google Maps <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      )}
      <div className="flex items-center justify-between border-t border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-600">
        <span>OpenStreetMap (Free Tier) • {markers.length} venue pin{markers.length === 1 ? "" : "s"}</span>
        <a
          href={gmapsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-medium text-rose-700 hover:underline"
        >
          Directions on Google Maps <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
