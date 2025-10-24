import { useEffect, useState, useCallback, useRef } from "react";

const { Tmapv2 } = window;

export const useMap = (
  mapRef,
  {
    onClickRestArea,
    selectedRestAreaId,
    setSelectedRestAreaId,
    setRouteInfo: setRouteInfoFromPage,
  }
) => {
  const [map, setMap] = useState(null);

  // 👇 React 상태 대신 ref로 관리 (리렌더 최소화)
  const markersRef = useRef({ start: null, end: null });
  const polylineRef = useRef(null);
  const restMarkerMapRef = useRef(new Map());
  const rafIdRef = useRef(null);

  /** ---------------- 지도 초기화 ---------------- */
  useEffect(() => {
    if (!mapRef.current || mapRef.current.firstChild || map) return;

    const createdMap = new Tmapv2.Map(mapRef.current, {
      center: new Tmapv2.LatLng(37.5665, 126.978),
      width: "100%",
      height: "100%",
      zoom: 14,
    });

    setMap(createdMap);
  }, [mapRef, map]);

  /** ---------------- 지도 이동 ---------------- */
  const moveToRestArea = (latitude, longitude) => {
    if (!map) return;
    const position = new Tmapv2.LatLng(latitude, longitude);
    map.setCenter(position);
    map.setZoom(14);
  };

  /** ---------------- 시작/도착 마커 설정 ---------------- */
  const setMarker = useCallback(
    (type, coord) => {
      if (!map) return;

      if (!coord || !coord.latitude || !coord.longitude) {
        if (markersRef.current[type]) {
          markersRef.current[type].setMap(null);
          markersRef.current[type] = null;
        }
        return;
      }

      const position = new Tmapv2.LatLng(coord.latitude, coord.longitude);
      if (markersRef.current[type]) {
        markersRef.current[type].setMap(null);
      }

      const iconUrl =
        type === "start"
          ? "/assets/start-marker.png"
          : "/assets/end-marker.png";

      const marker = new Tmapv2.Marker({
        position,
        map,
        icon: iconUrl,
        iconSize: new Tmapv2.Size(40, 40),
        iconAnchor: new Tmapv2.Point(20, 40),
      });

      markersRef.current[type] = marker;
    },
    [map]
  );

  /** ---------------- 휴게소 마커 설정(diff 업데이트) ---------------- */
  const setRestAreaMarkers = useCallback(
    (restAreas, highlightFn) => {
      if (!map) return;

      // 여러 번 호출되면 마지막 한 번만 실행
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);

      rafIdRef.current = requestAnimationFrame(() => {
        const markerMap = restMarkerMapRef.current;

        // 1️⃣ 기존 마커 중 삭제 대상 제거
        const incomingIds = new Set(restAreas.map((a) => a.restAreaId));
        for (const [id, marker] of markerMap.entries()) {
          if (!incomingIds.has(id)) {
            marker.setMap(null);
            markerMap.delete(id);
          }
        }

        // 2️⃣ 새 마커 추가 또는 기존 마커 업데이트
        restAreas.forEach((area) => {
          const id = area.restAreaId;
          const isSelected = id === selectedRestAreaId;
          const iconUrl = isSelected
            ? "/assets/restarea-marker-selected.png"
            : "/assets/restarea-marker.png";
          const position = new Tmapv2.LatLng(
            Number(area.yvalue),
            Number(area.xvalue)
          );

          const exist = markerMap.get(id);
          if (!exist) {
            const marker = new Tmapv2.Marker({
              position,
              map,
              icon: iconUrl,
              iconSize: new Tmapv2.Size(50, 50),
              iconAnchor: new Tmapv2.Point(18, 36),
            });

            marker.addListener("click", () => {
              setSelectedRestAreaId(id);
              highlightFn && highlightFn(id);
              onClickRestArea && onClickRestArea(id);
            });

            markerMap.set(id, marker);
          } else {
            exist.setIcon(iconUrl);
            if (!exist.getMap()) exist.setMap(map);
          }
        });
      });
    },
    [map, onClickRestArea, selectedRestAreaId, setSelectedRestAreaId]
  );

  /** ---------------- 경로 그리기 ---------------- */
  const drawRoute = useCallback(
    async (start, end) => {
      if (!start || !end || !map) return;

      const token = localStorage.getItem("accessToken");

      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }

      const requestData = {
        startX: start.longitude,
        startY: start.latitude,
        endX: end.longitude,
        endY: end.latitude,
      };

      try {
        const res = await fetch(
          "http://lgcns-miniproject.kro.kr:8088/api/v1/mini/tmap/route",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(requestData),
          }
        );

        const data = await res.json();
        const features = data.features;

        const pathCoords = [];
        features.forEach((f) => {
          if (f.geometry.type === "LineString") {
            f.geometry.coordinates.forEach(([lon, lat]) => {
              pathCoords.push({ latitude: lat, longitude: lon });
            });
          }
        });

        const line = new Tmapv2.Polyline({
          path: pathCoords.map(
            (p) => new Tmapv2.LatLng(p.latitude, p.longitude)
          ),
          strokeColor: "#2353f1ff",
          strokeWeight: 6,
          map,
        });

        polylineRef.current = line;

        const summary = features[0]?.properties || {};
        setRouteInfoFromPage({
          distance: summary.totalDistance,
          time: summary.totalTime,
        });

        return { polyline: line, pathCoords };
      } catch (err) {
        console.error("경로 요청 실패:", err);
      }
    },
    [map, setRouteInfoFromPage]
  );

  /** ---------------- 경로 초기화 ---------------- */
  const clearPolyline = () => {
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }
  };

  /** ---------------- 경로 POI 요청 ---------------- */
  const fetchPOIs = async ({ start, end, pathCoords }) => {
    if (!start || !end || !pathCoords?.length) return;

    const token = localStorage.getItem("accessToken");
    const sampledCoords = pathCoords.filter(
      (_, i) => i % Math.ceil(pathCoords.length / 300) === 0
    );

    const lineString = sampledCoords
      .map((coord) => `${coord.longitude},${coord.latitude}`)
      .join("_");

    const body = {
      startX: start.longitude.toString(),
      startY: start.latitude.toString(),
      endX: end.longitude.toString(),
      endY: end.latitude.toString(),
      userX: start.longitude.toString(),
      userY: start.latitude.toString(),
      radius: "2",
      searchType: "category",
      searchCategory: "C01",
      lineString,
    };

    try {
      const res = await fetch(
        "http://lgcns-miniproject.kro.kr:8088/api/v1/mini/tmap/poi_of_route",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(body),
        }
      );

      if (!res.ok) {
        const errText = await res.text();
        console.error(`API 오류 [${res.status}]:`, errText);
        return null;
      }

      const result = await res.json();
      return result;
    } catch (err) {
      console.error("fetchPOIs 에러:", err);
      return null;
    }
  };

  return {
    map,
    setMarker,
    drawRoute,
    fetchPOIs,
    setRestAreaMarkers,
    clearPolyline,
    moveToRestArea,
  };
};

/** ---------------- 거리 계산 유틸 ---------------- */
export function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
