import { useRef, useState, useEffect, useCallback } from "react";
import { useMap, getDistance } from "../hooks/UseMap";
import styles from "./MapPage.module.css";
import { useNavigate } from "react-router-dom";
import Button from "../components/common/Button/Button";
import Modal from "../components/common/Modal/Modal";
import ReviewModal from "../components/common/Modal/ReviewModal";
import ReviewListModal from "../components/common/Modal/ReviewListModal";
import ConfirmationModal from "../components/common/Modal/ConfirmationModal";
import UserInfoModal from "../components/common/Modal/UserInfoModal";
import Sidebar from "../components/Sidebar/Sidebar";
import { requestAIRecommendation } from "../api/aiApi";
import {
  getReviewsByRestArea,
  createReview,
  deleteReview,
  updateReview,
} from "../api/reviewApi";
import {
  addFavorite,
  getFavoritesByUserId,
  deleteFavorite,
} from "../api/favoriteApi";
import FavoriteListModal from "../components/common/Modal/FavoriteListModal";
import { toast } from "react-toastify";
import React from "react";

const keyLabel = {
  nursingRoom: "수유실",
  pharmacy: "약국",
  restSpot: "쉼터",
};

const keyToField = {
  nursingRoom: "수유실",
  pharmacy: "약국",
  restSpot: "쉼터",
};

// 로컬 더미 데이터 (restareas.json이 손상되었을 경우를 대비해 MapPage 내부에 샘플을 둡니다)
const localRestAreas = [
  {
    restAreaId: "R001",
    name: "한강휴게소",
    routeName: "경부고속도로",
    tel: "02-123-4567",
    yvalue: "37.5700",
    xvalue: "126.9769",
    code: "C001",
    direction: "상행",
  },
  {
    restAreaId: "R002",
    name: "남산휴게소",
    routeName: "영동고속도로",
    tel: "02-234-5678",
    yvalue: "37.5563",
    xvalue: "127.0037",
    code: "C002",
    direction: "하행",
  },
  {
    restAreaId: "R003",
    name: "서해안휴게소",
    routeName: "서해안고속도로",
    tel: "032-345-6789",
    yvalue: "36.6353",
    xvalue: "126.3456",
    code: "C003",
    direction: "상행",
  },
  {
    restAreaId: "R004",
    name: "동해휴게소",
    routeName: "동해고속도로",
    tel: "033-456-7890",
    yvalue: "37.5683",
    xvalue: "129.1234",
    code: "C004",
    direction: "하행",
  },
  {
    restAreaId: "R005",
    name: "춘천휴게소",
    routeName: "서울춘천고속도로",
    tel: "033-567-8901",
    yvalue: "37.8813",
    xvalue: "127.7298",
    code: "C005",
    direction: "상행",
  },
];

const MapPage = ({ isLoggedIn, setIsLoggedIn }) => {
  const cardRefs = useRef({});
  const highlightRestArea = (restAreaId) => {
    const card = cardRefs.current[restAreaId]?.current;
    if (!card) return;

    card.scrollIntoView({ behavior: "smooth", block: "center" });

    card.classList.add(styles.highlight);
    setTimeout(() => {
      card.classList.remove(styles.highlight);
    }, 2000);
  };

  const [mode, setMode] = useState("recent");
  const [selectedRestArea, setSelectedRestArea] = useState(null);
  const [allFacility, setAllFacility] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [startCoord, setStartCoord] = useState(null);
  const [endCoord, setEndCoord] = useState(null);
  const [startLabel, setStartLabel] = useState(null);
  const [endLabel, setEndLabel] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const mapRef = useRef(null);
  const [selectedRestAreaId, setSelectedRestAreaId] = useState(null);
  const scrollRef = useRef();

  const {
    setMarker,
    drawRoute,
    setRestAreaMarkers,
    map,
    clearPolyline,
    moveToRestArea,
  } = useMap(mapRef, {
    onClickRestArea: highlightRestArea,
    selectedRestAreaId,
    setSelectedRestAreaId,
    setRouteInfo,
  });

  const navigate = useNavigate();

  // 즐겨찾기 관련 상태
  const [favoriteList, setFavoriteList] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isFavoriteListModalOpen, setIsFavoriteListModalOpen] = useState(false);

  // 필터 상태
  const [foods, setFoods] = useState([]);
  const [filterKeys, setFilterKeys] = useState([]);
  const [foodSearch, setFoodSearch] = useState("");
  const [activeFoodSearch, setActiveFoodSearch] = useState("");
  const [displayList, setDisplayList] = useState([]);
  const [routeRestAreas, setRouteRestAreas] = useState([]);
  const [facilitiesData, setFacilitiesData] = useState({});
  const [isLoadingFacilities, setIsLoadingFacilities] = useState(false);
  const [allRestAreas, setAllRestAreas] = useState([]);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const handleOpenUserModal = () => setIsUserModalOpen(true);
  const handleCloseUserModal = () => setIsUserModalOpen(false);

  // AI
  const [aiPrompt, setAIPrompt] = useState("");
  const [aiResult, setAIResult] = useState("");
  const [isAIVisible, setIsAIVisible] = useState(false);
  const [showAIPopup, setShowAIPopup] = useState(false);
  const aiButtonRef = useRef(null);
  const [popupPosition, setPopupPosition] = useState({ top: 0, left: 0 });
  const [aiResponse, setAIResponse] = useState("");

  // 리뷰 관련
  const [reviews, setReviews] = useState([]);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isReviewListModalOpen, setIsReviewListModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  // ⬇️ review 객체를 직접 보관 (id X)
  const [reviewToDelete, setReviewToDelete] = useState(null);

  // -------------------- API 호출 --------------------
  // 모든 휴게소 불러오기
  useEffect(() => {
    // 로컬 더미 데이터 사용 — 백엔드 호출 없이 내부 샘플을 사용합니다.
    try {
      setAllRestAreas(localRestAreas);
      setDisplayList(localRestAreas.slice(0, 203));
      // 외부 food API를 호출하지 않음: 빈 foods로 초기화
      setFoods([]);
    } catch (err) {
      console.error("로컬 휴게소 데이터 로딩 실패", err);
    }
  }, []);

  // 즐겨찾기리스트
  const fetchFavoriteList = useCallback(
    async (userId) => {
      if (!userId) {
        setFavoriteList([]);
        return;
      }

      try {
        const favorites = await getFavoritesByUserId(userId);
        const mergedFavorites = favorites.map((fav) => {
          const matchedRestArea = allRestAreas.find(
            (area) => area.restAreaId === fav.restAreaId
          );
          return {
            ...fav,
            userId,
            restAreaName: matchedRestArea ? matchedRestArea.name : "정보 없음",
            routeName: matchedRestArea
              ? matchedRestArea.routeName
              : "정보 없음",
          };
        });

        setFavoriteList(mergedFavorites);
      } catch (error) {
        console.error("즐겨찾기 목록 조회 실패", error);
        setFavoriteList([]);
      }
    },
    [allRestAreas]
  );

  // 시설 정보 불러오기
  useEffect(() => {
    // 로컬 사용 시 백엔드 시설 호출을 생략합니다. 빈 시설 데이터로 둡니다.
    if (allRestAreas.length === 0) {
      setFacilitiesData({});
      setIsLoadingFacilities(false);
      return;
    }
    setFacilitiesData({});
    setIsLoadingFacilities(false);
  }, [allRestAreas]);

  useEffect(() => {
    if (selectedRestArea && isLoggedIn) {
      const userId = localStorage.getItem("userId");
      const isFav = favoriteList.some(
        (fav) => fav.restAreaId === selectedRestArea.restAreaId
      );
      setIsFavorite(isFav);
    }
  }, [selectedRestArea, favoriteList, isLoggedIn]);

  // 필터 로직
  useEffect(() => {
    if (isLoadingFacilities) return;

    const baseList = mode === "route" ? routeRestAreas : allRestAreas;
    let filteredList = [...baseList];

    if (filterKeys.length > 0) {
      filteredList = filteredList.filter((area) => {
        const fs = facilitiesData[area.restAreaId] || [];
        return filterKeys.every((key) => fs.includes(keyToField[key]));
      });
    }

    if (activeFoodSearch.trim()) {
      const foodMatches = foods.filter((food) =>
        food.foodName?.toLowerCase().includes(activeFoodSearch.toLowerCase())
      );
      const restIdsWithFood = new Set(foodMatches.map((f) => f.restAreaId));
      filteredList = filteredList.filter((area) =>
        restIdsWithFood.has(area.restAreaId)
      );
    }

    const hasFilters =
      filterKeys.length > 0 || activeFoodSearch.trim().length > 0;

    if (hasFilters) {
      setDisplayList(filteredList);
      if (mode !== "route" && mode !== "filter") setMode("filter");
    } else {
      if (mode === "route") {
        setDisplayList(routeRestAreas);
      } else {
        if (mode !== "recent") setMode("recent");
        setDisplayList(allRestAreas.slice(0, 203));
      }
    }
  }, [
    activeFoodSearch,
    filterKeys,
    mode,
    facilitiesData,
    foods,
    routeRestAreas,
    allRestAreas,
    isLoadingFacilities,
  ]);

  useEffect(() => {
    if (!isLoggedIn || displayList.length === 0 || !map) return;
    setRestAreaMarkers(displayList, highlightRestArea);
  }, [
    displayList,
    isLoggedIn,
    map,
    mode,
    selectedRestAreaId,
    setRestAreaMarkers,
  ]);

  const handleKey = (key) => {
    setFilterKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  // 음식검색
  const handleFoodSearch = () => {
    if (!foodSearch.trim()) {
      setActiveFoodSearch("");
      return;
    }
    setActiveFoodSearch(foodSearch);
  };

  const handleResetFilters = () => {
    setFilterKeys([]);
    setFoodSearch("");
    setActiveFoodSearch("");
  };

  // 장소검색
  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    try {
      const res = await fetch(
        `http://lgcns-miniproject.kro.kr:8088/api/v1/mini/tmap/poi?searchKeyword=${encodeURIComponent(
          searchTerm
        )}`
      );
      if (!res.ok) {
        throw new Error("POI 검색 실패");
      }
      const data = await res.json();
      const pois = data?.searchPoiInfo?.pois?.poi || [];
      setSearchResults(pois);
    } catch (err) {
      console.error("POI 검색 실패:", err);
    }
  };

  const handlePOIClick = (poi) => {
    const coord = {
      latitude: Number(poi.noorLat),
      longitude: Number(poi.noorLon),
    };
    if (!startCoord) {
      setStartCoord(coord);
      setStartLabel(poi.name);
      setMarker("start", coord);
    } else if (!endCoord) {
      setEndCoord(coord);
      setEndLabel(poi.name);
      setMarker("end", coord);
    }
    setSearchResults([]);
    setSearchTerm("");
  };

  useEffect(() => {
    if (startCoord && endCoord && isLoggedIn) handleSearchRoute();
  }, [startCoord, endCoord]);

  const handleSearchRoute = async () => {
    handleResetFilters();
    const result = await drawRoute(startCoord, endCoord);
    if (!result || !result.pathCoords) return;

    const matched = findRestAreasOnRoute(result.pathCoords);
    setRouteRestAreas(matched);
    setDisplayList(matched);
    setMode("route");
  };

  const findRestAreasOnRoute = (polylineCoords) => {
    const radius = 2000;
    const seen = new Set();
    return allRestAreas.filter((area) => {
      const key = `${area.name}-${area.direction}`;
      if (seen.has(key)) return false;
      const isNear = polylineCoords.some(
        (point) =>
          getDistance(
            point.latitude,
            point.longitude,
            Number(area.yvalue),
            Number(area.xvalue)
          ) < radius
      );
      if (isNear) {
        seen.add(key);
        return true;
      }
      return false;
    });
  };

  const resetStart = () => {
    setStartCoord(null);
    setStartLabel(null);
    setMarker("start", null);
    clearPolyline();
    setMode("recent");
    setDisplayList(allRestAreas.slice(0, 203));
    setRouteInfo(null);
  };
  const resetEnd = () => {
    setEndCoord(null);
    setEndLabel(null);
    setMarker("end", null);
    clearPolyline();
    setMode("recent");
    setDisplayList(allRestAreas.slice(0, 203));
    setRouteInfo(null);
  };

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    setIsLoggedIn(false);
    navigate("/login");
  };

  // 휴게소의 음식메뉴 10개 추출 (미사용이지만 남김)
  const getRandomFoods = (restAreaId, allFoods) => {
    const foodsForRestArea = allFoods.filter(
      (food) => food.restAreaId === restAreaId
    );
    for (let i = foodsForRestArea.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [foodsForRestArea[i], foodsForRestArea[j]] = [
        foodsForRestArea[j],
        foodsForRestArea[i],
      ];
    }
    return foodsForRestArea.slice(0, 6).map((food) => food.foodName);
  };

  // AI
  const handleAISubmit = async () => {
    if (!aiPrompt.trim()) return alert("프롬프트를 입력하세요.");
    const codes = displayList.map((area) => area.code);
    const response = await requestAIRecommendation(codes, aiPrompt);
    if (response) {
      setAIResponse(response);
    } else {
      setAIResponse({ error: "추천 결과를 불러오지 못했어요." });
    }
  };

  const handleAIClick = () => {
    if (aiButtonRef.current) {
      const rect = aiButtonRef.current.getBoundingClientRect();
      setPopupPosition({ top: rect.top + 30, left: rect.left + 10 });
    }
    setShowAIPopup(!showAIPopup);
  };

  useEffect(() => {
    if (!aiResponse || !aiResponse.restArea || !displayList.length) return;

    const matched = displayList.find(
      (area) => area.name === aiResponse.restArea
    );

    if (matched) {
      highlightRestArea(matched.restAreaId);
    } else {
      console.warn(
        "AI 응답 휴게소를 displayList에서 찾을 수 없음:",
        aiResponse.restArea
      );
    }
  }, [aiResponse, displayList]);

  // -------------------- 리뷰 기능 --------------------
  const handleOpenReviewModal = () => setIsReviewModalOpen(true);

  // 현재 로그인 사용자 id 헬퍼
  const getCurrentUserId = () => localStorage.getItem("userId");

  // ✅ 휴게소 변경 시 리뷰/편집 상태 초기화 (A→B 섞임 방지)
  useEffect(() => {
    setReviews([]);
    setEditingReview(null);
  }, [selectedRestArea?.restAreaId]);

  // 전체 리뷰 가져오기
  const handleOpenReviewListModal = async () => {
    if (!selectedRestArea) return;
    try {
      const fetchedReviews = await getReviewsByRestArea(
        selectedRestArea.restAreaId
      );
      setReviews(fetchedReviews);
      setIsReviewListModalOpen(true);
    } catch (error) {
      console.error("리뷰 불러오기 실패", error);
      toast("리뷰를 불러오지 못했어요.");
    }
  };

  // 리뷰 작성
  const handleReviewSubmit = async (newReview) => {
    const userId = getCurrentUserId();
    if (!userId) {
      toast("로그인이 필요합니다.");
      return;
    }
    if (!selectedRestArea) {
      toast("리뷰를 작성할 휴게소가 선택되지 않았습니다.");
      return;
    }
    try {
      await createReview({
        userId,
        restAreaId: selectedRestArea.restAreaId,
        rating: newReview.rating,
        comment: newReview.content,
      });
      const updated = await getReviewsByRestArea(selectedRestArea.restAreaId);
      setReviews(updated);
      toast("리뷰가 등록되었습니다.");
    } catch (error) {
      toast("리뷰 등록에 실패했습니다.");
    }
  };

  // 리뷰 수정 시작 (실행 전 소유자 검증)
  const handleReviewEditStart = (reviewToEdit) => {
    const uid = getCurrentUserId();
    if (!uid) {
      toast("로그인이 필요합니다.");
      return;
    }
    if (String(reviewToEdit.userId) !== String(uid)) {
      toast("본인이 작성한 리뷰만 수정할 수 있어요.");
      return;
    }
    setEditingReview(reviewToEdit);
    setIsReviewModalOpen(true);
    setIsReviewListModalOpen(false);
  };

  // 리뷰 수정 완료
  const handleReviewUpdate = async (updatedData) => {
    const userId = getCurrentUserId();
    if (!selectedRestArea || !selectedRestArea.restAreaId || !userId) {
      toast("리뷰 수정에 필요한 정보가 부족합니다.");
      return;
    }
    try {
      await updateReview(editingReview.reviewId, {
        userId,
        restAreaId: selectedRestArea.restAreaId,
        rating: updatedData.rating,
        comment: updatedData.content,
      });
      const updated = await getReviewsByRestArea(selectedRestArea.restAreaId);
      setReviews(updated);
      setEditingReview(null);
      toast("리뷰가 수정되었습니다.");
    } catch (error) {
      console.error("리뷰 수정 실패:", error);
      toast("리뷰 수정에 실패했습니다.");
    }
  };

  // 리뷰 삭제 확인 (ReviewListModal이 review 객체를 넘김)
  const handleConfirmDelete = (review) => {
    const uid = getCurrentUserId();
    if (!uid) {
      toast("로그인이 필요합니다.");
      return;
    }
    if (String(review.userId) !== String(uid)) {
      toast("본인이 작성한 리뷰만 삭제할 수 있어요.");
      return;
    }
    setIsConfirmModalOpen(true);
    setReviewToDelete(review);
  };

  // 실제 삭제 (2차 소유자 검증 포함)
  const executeDelete = async () => {
    try {
      const uid = getCurrentUserId();
      if (!reviewToDelete || String(reviewToDelete.userId) !== String(uid)) {
        setIsConfirmModalOpen(false);
        setReviewToDelete(null);
        toast("삭제 권한이 없습니다.");
        return;
      }
      await deleteReview(reviewToDelete.reviewId);
      setReviews((prev) =>
        prev.filter((r) => r.reviewId !== reviewToDelete.reviewId)
      );
      toast("리뷰가 삭제되었습니다.");
    } catch (error) {
      toast("리뷰 삭제에 실패했습니다.");
    } finally {
      setIsConfirmModalOpen(false);
      setReviewToDelete(null);
    }
  };

  // -------------------- 즐겨찾기 --------------------
  const handleOpenFavoriteListModal = () => {
    if (allRestAreas.length === 0) {
      toast("데이터를 불러오는 중입니다. 잠시 후 다시 시도해 주세요.");
      return;
    }

    const userId = localStorage.getItem("userId");
    if (userId) {
      fetchFavoriteList(userId);
    } else {
      return;
    }
    setIsFavoriteListModalOpen(true);
  };

  const handleCloseFavoriteListModal = () => {
    setIsFavoriteListModalOpen(false);
  };

  const handleAddFavorite = async () => {
    const userId = localStorage.getItem("userId");
    if (!userId || !selectedRestArea) {
      return;
    }
    try {
      const description = `${selectedRestArea.name} 즐겨찾기`;
      await addFavorite(userId, selectedRestArea.restAreaId, description);
      const updatedFavorites = await getFavoritesByUserId(userId);
      setFavoriteList(updatedFavorites);

      const isNowFavorite = updatedFavorites.some(
        (fav) => fav.restAreaId === selectedRestArea.restAreaId
      );
      setIsFavorite(isNowFavorite);
      toast("즐겨찾기에 추가되었습니다.");

      const updatedUserId = localStorage.getItem("userId");
      fetchFavoriteList(updatedUserId);
    } catch (error) {}
  };

  const handleDeleteFavorite = async () => {
    const userId = localStorage.getItem("userId");
    if (!userId || !selectedRestArea) {
      toast("로그인이 필요하거나 휴게소가 선택되지 않았습니다.");
      return;
    }

    try {
      const currentFavorite = favoriteList.find(
        (fav) => fav.restAreaId === selectedRestArea.restAreaId
      );

      if (!currentFavorite) {
        toast("즐겨찾기 정보를 찾을 수 없습니다.");
        return;
      }

      await deleteFavorite(currentFavorite.favoriteId);
      toast("즐겨찾기에서 삭제되었습니다.");

      const updatedFavorites = await getFavoritesByUserId(userId);
      setFavoriteList(updatedFavorites);

      const stillFavorite = updatedFavorites.some(
        (fav) => fav.restAreaId === selectedRestArea.restAreaId
      );
      setIsFavorite(stillFavorite);
    } catch (error) {
      console.error("즐겨찾기 삭제 실패:", error);
      toast("즐겨찾기 삭제에 실패했습니다.");
    }
  };

  const handleSelectFavorite = (restAreaId) => {
    const areaToShow = allRestAreas.find(
      (area) => area.restAreaId === restAreaId
    );

    if (areaToShow) {
      setIsFavoriteListModalOpen(false);
      setSelectedRestArea(areaToShow);
    } else {
      toast.error("휴게소 정보를 찾을 수 없습니다.");
    }
  };

  useEffect(() => {
    if (searchResults.length === 0) return;
    const el = scrollRef.current;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (el) {
          el.scrollTop = 0;
        }
      });
    });
  }, [searchResults]);

  // -------------------- 렌더링 --------------------
  return (
    <div style={{ display: "flex", height: "100vh" }}>
      {/* 왼쪽 사이드바 */}
      <div className={styles.sidebar}>
        {/* 상단: 로고, 로그인, 검색 */}
        <div className={styles.searchContainer}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div style={{ display: "flex", alignItems: "center" }}>
              <h2 className={styles.logoTitle}>요기조기</h2>
              <img
                src="Yogi.png"
                alt="로고"
                style={{ width: "55px", height: "55px", marginTop: "-30px" }}
              />
            </div>
            {isLoggedIn ? (
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <Button onClick={handleOpenUserModal}>내정보</Button>
                <Button
                  onClick={() => {
                    localStorage.clear();
                    window.location.reload();
                  }}
                >
                  로그아웃
                </Button>
              </div>
            ) : (
              <Button onClick={handleLogout}>로그인</Button>
            )}
          </div>

          {/* 내정보 모달 */}
          {isUserModalOpen && (
            <UserInfoModal
              onClose={handleCloseUserModal}
              isLoggedIn={isLoggedIn}
              onOpenFavorites={handleOpenFavoriteListModal}
            />
          )}

          {/* 출발/도착지 상태 표시 */}
          <div style={{ marginTop: "10px" }}>
            {startLabel && (
              <p>
                출발지: {startLabel}
                <span
                  style={{ color: "gray", cursor: "pointer" }}
                  onClick={resetStart}
                >
                  {" "}
                  x{" "}
                </span>
              </p>
            )}
            {endLabel && (
              <p>
                도착지: {endLabel}
                <span
                  style={{ color: "gray", cursor: "pointer" }}
                  onClick={resetEnd}
                >
                  {" "}
                  x{" "}
                </span>
              </p>
            )}
          </div>

          {/* 장소검색창 */}
          <div className={styles.search}>
            <input
              className={styles.search__input}
              type="text"
              placeholder="장소, 주소 검색"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearch();
              }}
            />
            <button className={styles.search__button} onClick={handleSearch}>
              <svg
                className={styles.search__icon}
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
              >
                <path
                  d="M15.5 14h-.79l-.28-.27a6.471 6.471 0 001.48-5.34C15.2 5.01 12.19 2 8.6 2S2 5.01
               2 8.6s3.01 6.6 6.6 6.6c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6.9 
               0C6.01 14 4 11.99 4 9.6S6.01 5.2 8.6 5.2 13.2 7.21 13.2 9.6 11.19 14 8.6 14z"
                ></path>
              </svg>
            </button>
          </div>
        </div>

        {/* 하단: 스크롤 가능한 내용 */}
        <div className={styles.scrollableContent} ref={scrollRef}>
          <ul>
            {searchResults.map((poi, index) => (
              <li key={poi.pkey || `${poi.name}-${index}`}>
                {poi.name} - {poi.upperAddrName} {poi.middleAddrName}
                <Button
                  onClick={() => handlePOIClick(poi)}
                  style={{ marginLeft: "5px" }}
                >
                  선택
                </Button>
              </li>
            ))}
          </ul>

          {/* 휴게소 리스트 */}
          <h3 style={{ marginTop: "30px", padding: "20px" }}>
            {mode === "route" ? "경로 내 휴게소" : "전국 휴게소 리스트"}
            {/* AI 아이콘과 말풍선 input */}
            <div style={{ position: "relative", marginTop: "-70px" }}>
              {/* 아이콘 */}
              <div
                ref={aiButtonRef}
                onClick={handleAIClick}
                style={{
                  position: "absolute",
                  top: "30px",
                  right: "0px",
                  cursor: "pointer",
                  zIndex: 1001,
                  width: "48px",
                  height: "48px",
                  borderRadius: "50%",
                  backgroundColor: "#fff",
                  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: "bold",
                  color: "#124fff",
                  fontSize: "19px",
                }}
              >
                AI
              </div>

              {/* 말풍선 */}
              {showAIPopup && (
                <div
                  style={{
                    position: "fixed",
                    top: `${popupPosition.top}px`,
                    left: `${popupPosition.left}px`,
                    width: "300px",
                    background: "#f8f9ff",
                    borderRadius: "12px",
                    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
                    padding: "16px",
                    zIndex: 2000,
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    fontFamily: "'Noto Sans KR', sans-serif",
                  }}
                >
                  {/* 헤더 + 닫기 버튼 */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div
                      style={{
                        fontWeight: "bold",
                        fontSize: "16px",
                        color: "#124fff",
                      }}
                    >
                      AI에게 물어보기
                    </div>
                    <button
                      onClick={() => setShowAIPopup(false)}
                      style={{
                        background: "transparent",
                        border: "none",
                        fontSize: "16px",
                        fontWeight: "bold",
                        cursor: "pointer",
                        color: "#888",
                      }}
                      aria-label="Close"
                    >
                      ×
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="예: 맛있는 휴게소 음식 추천해줘"
                    value={aiPrompt}
                    onChange={(e) => setAIPrompt(e.target.value)}
                    style={{
                      padding: "10px",
                      borderRadius: "8px",
                      border: "1px solid #ccc",
                      fontSize: "14px",
                    }}
                  />
                  <button
                    onClick={handleAISubmit}
                    style={{
                      backgroundColor: "#124fff",
                      color: "white",
                      border: "none",
                      padding: "10px",
                      borderRadius: "8px",
                      cursor: "pointer",
                      fontWeight: "bold",
                      fontSize: "14px",
                    }}
                  >
                    추천받기
                  </button>
                  {/* ai 응답 말풍선 */}
                  {aiResponse && (
                    <div
                      style={{
                        marginTop: "10px",
                        padding: "10px",
                        border: "1px solid #ccc",
                        borderRadius: "8px",
                        backgroundColor: "#fff",
                        fontSize: "14px",
                      }}
                    >
                      <div style={{ fontWeight: "bold", marginBottom: "6px" }}>
                        {aiResponse.restArea} 휴게소 추천 결과:
                      </div>

                      {Array.isArray(aiResponse.recommends) ? (
                        aiResponse.recommends.map((rec, index) => (
                          <div key={index} style={{ marginBottom: "8px" }}>
                            <div>
                              음식: <strong>{rec.food}</strong>
                            </div>
                            <div>매장명: {rec.name}</div>
                            <div>추천 이유: {rec.reason}</div>
                          </div>
                        ))
                      ) : (
                        <div>추천 정보가 없습니다.</div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </h3>
          {displayList.length > 0 ? (
            displayList.map((area, index) => {
              if (!cardRefs.current[area.restAreaId]) {
                cardRefs.current[area.restAreaId] = React.createRef();
              }

              return (
                <div
                  key={area.restAreaId || index}
                  className={styles.customFancyCard}
                  ref={cardRefs.current[area.restAreaId]}
                  onClick={() => {
                    if (!isLoggedIn) return;
                    setSelectedRestArea(area);
                    moveToRestArea(Number(area.yvalue), Number(area.xvalue));
                    setSelectedRestAreaId(area.restAreaId);
                  }}
                  style={{ cursor: isLoggedIn ? "pointer" : "default" }}
                >
                  <div className={styles.title}>{area.name}</div>
                  {/* 카드 시설/음식 정보 */}
                  <div
                    className={styles.description}
                    style={{ display: "flex", gap: "50px" }}
                  >
                    <div style={{ flexShrink: 0, minWidth: "50px" }}>
                      {facilitiesData[area.restAreaId]?.length > 0 ? (
                        <ul>
                          {facilitiesData[area.restAreaId]
                            .slice(0, 6)
                            .map((f, idx) => (
                              <li key={idx}>{f}</li>
                            ))}
                        </ul>
                      ) : (
                        <p style={{ paddingLeft: "20px" }}>시설 정보 없음</p>
                      )}
                    </div>

                    <div>
                      {foods.filter((f) => f.restAreaId === area.restAreaId)
                        .length > 0 ? (
                        <ul
                          style={{
                            listStyleType: "disc",
                            listStylePosition: "inside",
                          }}
                        >
                          {foods
                            .filter((f) => f.restAreaId === area.restAreaId)
                            .slice(0, 6)
                            .map((food) => (
                              <li
                                key={food.foodId}
                                style={{
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {food.foodName}
                              </li>
                            ))}
                        </ul>
                      ) : (
                        <p style={{ paddingLeft: "20px" }}>메뉴 정보 없음</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <p style={{ marginLeft: "20px" }}>휴게소가 없습니다.</p>
          )}
        </div>
      </div>

      {/* 오른쪽 지도 */}
      <div style={{ flex: 1, position: "relative" }}>
        {/* 검색창 */}
        <div
          style={{
            position: "absolute",
            top: "3px",
            right: "50px",
            zIndex: 1001,
            background: "transparent",
            padding: "8px 12px",
            borderRadius: "8px",
            boxShadow: "none",
          }}
        >
          <div className={styles.search}>
            <input
              className={styles.search__input}
              type="text"
              placeholder="음식으로 검색"
              value={foodSearch}
              onChange={(e) => setFoodSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleFoodSearch();
              }}
            />
            <button
              className={styles.search__button}
              onClick={handleFoodSearch}
            >
              <svg
                className={styles.search__icon}
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
              >
                <path
                  d="M15.5 14h-.79l-.28-.27a6.471 6.471 0 001.48-5.34C15.2 5.01 12.19 2 8.6 2S2 5.01
               2 8.6s3.01 6.6 6.6 6.6c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6.9 
               0C6.01 14 4 11.99 4 9.6S6.01 5.2 8.6 5.2 13.2 7.21 13.2 9.6 11.19 14 8.6 14z"
                ></path>
              </svg>
            </button>
          </div>
        </div>

        {/* 필터 버튼들 */}
        <div
          style={{
            position: "absolute",
            top: "20px",
            left: "14%",
            transform: "translateX(-50%)",
            zIndex: 1000,
            display: "flex",
            gap: 15,
            background: "transparent",
            padding: "6px 10px",
            borderRadius: 8,
            boxShadow: "none",
          }}
        >
          <Button
            variant="filter"
            aria-pressed={filterKeys.includes("nursingRoom")}
            onClick={() => handleKey("nursingRoom")}
          >
            {keyLabel.nursingRoom}
          </Button>
          <Button
            variant="filter"
            aria-pressed={filterKeys.includes("pharmacy")}
            onClick={() => handleKey("pharmacy")}
          >
            {keyLabel.pharmacy}
          </Button>
          <Button
            variant="filter"
            aria-pressed={filterKeys.includes("restSpot")}
            onClick={() => handleKey("restSpot")}
          >
            {keyLabel.restSpot}
          </Button>
          <Button variant="filter" onClick={handleResetFilters}>
            전체
          </Button>
        </div>
        <div ref={mapRef} style={{ width: "100%", height: "100%" }} />

        <div style={{ flex: 1, position: "relative" }}>
          {/* 경로 정보 */}
          {routeInfo && (
            <div className={styles.routeInfoCard}>
              <svg className={styles.wave} viewBox="0 0 88 88">
                <path
                  d="M50,0 C50,0 44,14 26,16 C13,18 0,0 0,0 L0,88 L88,88 L88,0 C88,0 72,6 64,6 C56,6 50,0 50,0 Z"
                  fill="#124fff"
                ></path>
              </svg>
              <div className={styles.iconContainer}>
                <svg
                  className={styles.icon}
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5S13.38 11.5 12 11.5z"
                    fill="currentColor"
                  />
                </svg>
              </div>
              <div className={styles["message-text-container"]}>
                <p className={styles["message-text"]}>
                  거리: {(routeInfo.distance / 1000).toFixed(2)}km
                </p>
                <p className={styles["sub-text"]}>
                  예상 시간: {Math.round(routeInfo.time / 60)}분
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 모달들 */}
      <Modal
        isOpen={!!selectedRestArea}
        onClose={() => setSelectedRestArea(null)}
      >
        {selectedRestArea && (
          <div>
            <h2>{selectedRestArea.name}</h2>
            <p>도로: {selectedRestArea.routeName}</p>
            <p>전화번호: {selectedRestArea.tel}</p>
            <h3>시설 정보</h3>
            {facilitiesData[selectedRestArea.restAreaId] &&
            facilitiesData[selectedRestArea.restAreaId].length > 0 ? (
              <ul>
                {facilitiesData[selectedRestArea.restAreaId].map(
                  (facilityName, index) => (
                    <li key={index}>{facilityName}</li>
                  )
                )}
              </ul>
            ) : (
              <p>시설 정보 없음</p>
            )}

            <h3>음식 정보</h3>
            {foods.filter(
              (food) => food.restAreaId === selectedRestArea.restAreaId
            ).length > 0 ? (
              <div
                style={{
                  maxHeight: "200px",
                  overflowY: "auto",
                  border: "1px solid #eee",
                  borderRadius: "8px",
                  padding: "10px",
                }}
              >
                <ul
                  style={{
                    listStyleType: "disc",
                    paddingLeft: "20px",
                    margin: 0,
                  }}
                >
                  {foods
                    .filter(
                      (food) => food.restAreaId === selectedRestArea.restAreaId
                    )
                    .map((food) => (
                      <li key={food.foodId}>{food.foodName}</li>
                    ))}
                </ul>
              </div>
            ) : (
              <p>음식 정보 없음</p>
            )}
            <Button onClick={handleOpenReviewModal}>리뷰 작성</Button>
            <Button
              onClick={handleOpenReviewListModal}
              style={{ marginLeft: "10px" }}
            >
              리뷰 보기
            </Button>
            {isLoggedIn &&
              (isFavorite ? (
                <Button
                  onClick={handleDeleteFavorite}
                  style={{ marginLeft: "10px", backgroundColor: "red" }}
                >
                  즐겨찾기 삭제
                </Button>
              ) : (
                <Button
                  onClick={handleAddFavorite}
                  style={{ marginLeft: "10px" }}
                >
                  즐겨찾기 추가
                </Button>
              ))}
          </div>
        )}
      </Modal>

      {/* 리뷰 작성/수정 모달 */}
      <ReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => {
          setIsReviewModalOpen(false);
          setEditingReview(null);
        }}
        onSubmit={handleReviewSubmit}
        onUpdate={handleReviewUpdate}
        onDeleteReview={handleConfirmDelete}
        editingReview={editingReview}
      />

      {/* 리뷰 목록 모달 — currentUserId 전달 필수 */}
      <ReviewListModal
        isOpen={isReviewListModalOpen}
        onClose={() => setIsReviewListModalOpen(false)}
        reviews={reviews}
        onDeleteReview={handleConfirmDelete} // ⬅ review 객체가 들어옴
        onEditReview={handleReviewEditStart}
        currentUserId={localStorage.getItem("userId")}
      />

      {/* 리뷰 삭제 확인 모달 */}
      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        title="리뷰 삭제 확인"
        message="정말로 이 리뷰를 삭제하시겠습니까?"
        onConfirm={executeDelete}
      />

      {/* 즐겨찾기 목록 모달 */}
      <FavoriteListModal
        isOpen={isFavoriteListModalOpen}
        onClose={handleCloseFavoriteListModal}
        favoriteList={favoriteList}
        onDeleteFavorite={handleDeleteFavorite}
        onSelectFavorite={handleSelectFavorite}
      />
    </div>
  );
};

export default MapPage;
