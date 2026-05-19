import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API_BASE = 'http://localhost:5174';

function App() {
  const [champion, setChampion] = useState(localStorage.getItem('champion') || '브랜드');
  const [tier, setTier] = useState('전체');
  const [augments, setAugments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const sourceUrl = useMemo(() => 'https://op.gg/ko/lol/modes/aram-mayhem', []);

  async function loadAugments() {
    setLoading(true);
    setMessage('');
    localStorage.setItem('champion', champion);

    try {
      const params = new URLSearchParams();
      if (champion.trim()) params.set('champion', champion.trim());
      if (tier !== '전체') params.set('tier', tier);

      const response = await fetch(`${API_BASE}/api/augments?${params.toString()}`);
      const result = await response.json();

      if (!result.ok) throw new Error(result.message || '데이터 조회 실패');
      setAugments(result.data || []);
      if ((result.data || []).length === 0) {
        setMessage('해당 챔피언으로 필터링된 증강이 없습니다. 챔피언명을 바꾸거나 전체 검색을 확인해 주세요.');
      }
    } catch (error) {
      setMessage(error.message);
      setAugments([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAugments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier]);

  return (
    <main className="page">
      <section className="hero">
        <p className="eyebrow">ARAM Mayhem Helper · Desktop MVP</p>
        <h1>증강 추천 오버레이</h1>
        <p className="description">
          항상 위 작은 창으로 띄워두고, 챔피언 기준 추천 증강을 빠르게 확인하는 데스크탑 MVP입니다.
        </p>
      </section>

      <section className="panel control-panel">
        <label>
          챔피언명
          <input
            value={champion}
            onChange={(event) => setChampion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') loadAugments();
            }}
            placeholder="예: 브랜드, 제라스, 애쉬"
          />
        </label>

        <label>
          티어
          <select value={tier} onChange={(event) => setTier(event.target.value)}>
            <option>전체</option>
            <option>실버</option>
            <option>골드</option>
            <option>프리즘</option>
          </select>
        </label>

        <button onClick={loadAugments} disabled={loading}>
          {loading ? '불러오는 중' : '추천 증강 보기'}
        </button>
      </section>

      <section className="summary">
        <div>
          <strong>{champion || '전체'}</strong>
          <span> 기준 추천 증강 {augments.length}개</span>
        </div>
        <a href={sourceUrl} target="_blank" rel="noreferrer">OP.GG 원본 열기</a>
      </section>

      {message && <div className="notice">{message}</div>}

      <section className="grid">
        {augments.map((item) => (
          <article className="card" key={`${item.rank}-${item.name}`}>
            <div className="card-head">
              <span className="rank">#{item.rank}</span>
              <span className="tier">{item.tier}</span>
            </div>
            <h2>{item.name}</h2>
            <p>{item.description || '설명 데이터가 비어 있습니다.'}</p>
            <div className="champions">
              {item.champions.map((name) => <span key={name}>{name}</span>)}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
