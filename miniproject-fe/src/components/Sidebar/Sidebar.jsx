import React from "react";
import styles from "../../pages/MapPage.module.css";

const Sidebar = ({
  isLoggedIn,
  handleLogout,
  handleOpenUserModal,
  isUserModalOpen,
  handleCloseUserModal,
  handleOpenFavoriteListModal,
  startLabel,
  endLabel,
  resetStart,
  resetEnd,
  searchTerm,
  setSearchTerm,
  handleSearch,
  searchResults,
  handlePOIClick,
  scrollRef,
  displayList,
  mode,
  aiButtonRef,
  handleAIClick,
  showAIPopup,
  popupPosition,
  aiPrompt,
  setAIPrompt,
  handleAISubmit,
  aiResponse,
  cardRefs,
  facilitiesData,
  foods,
  setSelectedRestArea,
  moveToRestArea,
  setSelectedRestAreaId,
  isFavorite,
  handleAddFavorite,
  handleDeleteFavorite,
  handleSelectFavorite,
}) => {
  return (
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
              <button onClick={handleOpenUserModal}>내정보</button>
              <button
                onClick={() => {
                  localStorage.clear();
                  window.location.reload();
                }}
              >
                로그아웃
              </button>
            </div>
          ) : (
            <button onClick={handleLogout}>로그인</button>
          )}
        </div>

        {/* 출발/도착지 상태 표시 */}
        <div style={{ marginTop: "10px" }}>
          {startLabel && (
            <p>
              출발지: {startLabel}
              <span style={{ color: "gray", cursor: "pointer" }} onClick={resetStart}>
                {" "} x {" "}
              </span>
            </p>
          )}
          {endLabel && (
            <p>
              도착지: {endLabel}
              <span style={{ color: "gray", cursor: "pointer" }} onClick={resetEnd}>
                {" "} x {" "}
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
            🔍
          </button>
        </div>
      </div>

      {/* 하단: 스크롤 가능한 내용 */}
      <div className={styles.scrollableContent} ref={scrollRef}>
        <ul>
          {searchResults.map((poi, index) => (
            <li key={poi.pkey || `${poi.name}-${index}`}>
              {poi.name} - {poi.upperAddrName} {poi.middleAddrName}
              <button onClick={() => handlePOIClick(poi)} style={{ marginLeft: "5px" }}>
                선택
              </button>
            </li>
          ))}
        </ul>

        {/* 휴게소 리스트 */}
        <h3 style={{ marginTop: "30px", padding: "20px" }}>
          {mode === "route" ? "경로 내 휴게소" : "전국 휴게소 리스트"}
          <div style={{ position: "relative", marginTop: "-70px" }}>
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
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ fontWeight: "bold", fontSize: "16px", color: "#124fff" }}>
                    AI에게 물어보기
                  </div>
                  <button onClick={() => {}} style={{ background: "transparent", border: "none", fontSize: "16px", fontWeight: "bold", cursor: "pointer", color: "#888" }} aria-label="Close">
                    ×
                  </button>
                </div>
                <input type="text" placeholder="예: 맛있는 휴게소 음식 추천해줘" value={aiPrompt} onChange={(e) => setAIPrompt(e.target.value)} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #ccc", fontSize: "14px" }} />
                <button onClick={handleAISubmit} style={{ backgroundColor: "#124fff", color: "white", border: "none", padding: "10px", borderRadius: "8px", cursor: "pointer", fontWeight: "bold", fontSize: "14px" }}>
                  추천받기
                </button>

                {aiResponse && (
                  <div style={{ marginTop: "10px", padding: "10px", border: "1px solid #ccc", borderRadius: "8px", backgroundColor: "#fff", fontSize: "14px" }}>
                    <div style={{ fontWeight: "bold", marginBottom: "6px" }}>{aiResponse.restArea} 휴게소 추천 결과:</div>
                    {Array.isArray(aiResponse.recommends) ? (
                      aiResponse.recommends.map((rec, index) => (
                        <div key={index} style={{ marginBottom: "8px" }}>
                          <div>음식: <strong>{rec.food}</strong></div>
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
                <div className={styles.description} style={{ display: "flex", gap: "50px" }}>
                  <div style={{ flexShrink: 0, minWidth: "50px" }}>
                    {facilitiesData[area.restAreaId]?.length > 0 ? (
                      <ul>
                        {facilitiesData[area.restAreaId].slice(0, 6).map((f, idx) => (
                          <li key={idx}>{f}</li>
                        ))}
                      </ul>
                    ) : (
                      <p style={{ paddingLeft: "20px" }}>시설 정보 없음</p>
                    )}
                  </div>

                  <div>
                    {foods.filter((f) => f.restAreaId === area.restAreaId).length > 0 ? (
                      <ul style={{ listStyleType: "disc", listStylePosition: "inside" }}>
                        {foods.filter((f) => f.restAreaId === area.restAreaId).slice(0, 6).map((food) => (
                          <li key={food.foodId} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{food.foodName}</li>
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
  );
};

export default Sidebar;
