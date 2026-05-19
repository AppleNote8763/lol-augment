import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import axios from 'axios';
import * as cheerio from 'cheerio';

const app = express();
const PORT = process.env.PORT || 5174;
const OP_GG_URL = 'https://op.gg/ko/lol/modes/aram-mayhem';

app.use(cors());
app.use(express.json());

const CACHE_TTL = 1000 * 60 * 10;
let augmentCache = { at: 0, data: [] };

function normalizeText(text = '') {
  return text.replace(/\s+/g, ' ').trim();
}

function pickTier(index, name) {
  if (name.includes('프리즘')) return '프리즘';
  if (name.includes('골드')) return '골드';
  // OP.GG 화면은 전체/실버/골드/프리즘 필터가 있고, 카드 자체에는 명시 티어가 없는 항목도 있습니다.
  // MVP에서는 랭킹 순서를 rank로 쓰고, 티어는 미상 처리합니다.
  return '미상';
}

function parseAugmentsFromHtml(html) {
  const $ = cheerio.load(html);
  const bodyText = normalizeText($('body').text());

  // OP.GG SSR 텍스트에서 증강 영역만 대략 추출합니다.
  const start = bodyText.indexOf('증강체 검색');
  const end = bodyText.indexOf('© OP.GG');
  const targetText = start >= 0 ? bodyText.slice(start, end > start ? end : undefined) : bodyText;

  // 이미지 alt에는 추천 챔피언명이 들어갑니다. 단, 카드 구조가 바뀔 수 있어 fallback 데이터로만 사용합니다.
  const imageAlts = [];
  $('img').each((_, el) => {
    const alt = normalizeText($(el).attr('alt') || '');
    if (alt && !alt.includes('OP.GG') && !alt.includes('logo')) imageAlts.push(alt);
  });

  const knownChampionNames = [
    '가렌','갈리오','갱플랭크','그라가스','그레이브즈','그웬','나르','나미','나서스','나피리','노틸러스','녹턴','누누와 윌럼프','니달리','니코','닐라','다리우스','다이애나','드레이븐','라이즈','라칸','람머스','럭스','럼블','레나타 글라스크','레넥톤','레오나','렉사이','렐','렝가','루시안','룰루','르블랑','리 신','리븐','리산드라','릴리아','마스터 이','마오카이','말자하','말파이트','멜','모데카이저','모르가나','문도 박사','미스 포츈','밀리오','바드','바루스','바이','베이가','베인','벡스','벨베스','벨코즈','볼리베어','브라움','브라이어','브랜드','블라디미르','블리츠크랭크','비에고','빅토르','뽀삐','사미라','사이온','사일러스','샤코','세나','세라핀','세주아니','세트','소나','소라카','쉔','쉬바나','스몰더','스웨인','스카너','시비르','신 짜오','신드라','신지드','쓰레쉬','아리','아무무','아우렐리온 솔','아이번','아지르','아칼리','아크샨','아트록스','아펠리오스','알리스타','암베사','애니','애니비아','애쉬','야스오','에코','엘리스','오공','오로라','오른','오리아나','올라프','요네','요릭','우디르','우르곳','워윅','유나라','유미','이렐리아','이블린','이즈리얼','일라오이','자르반 4세','자야','자이라','자크','자헨','잔나','잭스','제드','제라스','제리','제이스','조이','직스','진','질리언','징크스','초가스','카르마','카밀','카사딘','카서스','카시오페아','카이사','카직스','카타리나','칼리스타','케넨','케이틀린','케인','케일','코그모','코르키','퀸','크산테','클레드','키아나','킨드레드','타릭','탈론','탈리야','탐 켄치','트런들','트리스타나','트린다미어','트위스티드 페이트','트위치','티모','파이크','판테온','피들스틱','피오라','피즈','하이머딩거','헤카림','흐웨이'
  ];

  // 텍스트 기반 파서는 OP.GG 카드 리스트가 서버 렌더링되어 있을 때 작동합니다.
  const seeds = [
    '마법 미사일','흡혈병','전환: 프리즘','치명적 미사일','처형자','극악무도','보석 건틀릿','상급 조준경 부착','바늘에 실 끼우기','우당탕탕','할머니의 고추기름','축소 엔진','탱크 엔진','거인 학살자','영혼의 포식자','사악한 정신','선혈포식','공허 균열','유레카','중량 폭주','처형 시간','태풍','오만 업그레이드','퀘스트: 강철 같은 심장','전환: 골드','능수능란','시작부터 끝까지','능력치 더하기 능력치!','천상의 신체','벼락'
  ];

  const augments = [];
  for (let i = 0; i < seeds.length; i += 1) {
    const name = seeds[i];
    const nextName = seeds[i + 1];
    const from = targetText.indexOf(name);
    if (from < 0) continue;
    const to = nextName ? targetText.indexOf(nextName, from + name.length) : from + 500;
    const chunk = targetText.slice(from + name.length, to > from ? to : from + 500);
    const champions = knownChampionNames.filter((champ) => chunk.includes(champ)).slice(0, 5);
    const description = normalizeText(chunk.replace(new RegExp(knownChampionNames.join('|'), 'g'), '')).slice(0, 180);
    augments.push({
      rank: augments.length + 1,
      name,
      tier: pickTier(i, name),
      description,
      champions,
      source: OP_GG_URL,
    });
  }

  return augments;
}

async function fetchAugments() {
  const now = Date.now();
  if (augmentCache.data.length && now - augmentCache.at < CACHE_TTL) return augmentCache.data;

  const response = await axios.get(OP_GG_URL, {
    headers: {
      'User-Agent': 'Mozilla/5.0 ARAM-Augment-Helper/0.1',
      'Accept-Language': 'ko-KR,ko;q=0.9,en;q=0.8',
    },
    timeout: 15000,
  });

  const data = parseAugmentsFromHtml(response.data);
  augmentCache = { at: now, data };
  return data;
}

app.get('/api/health', (_, res) => {
  res.json({ ok: true });
});

app.get('/api/augments', async (req, res) => {
  try {
    const champion = normalizeText(req.query.champion || '');
    const tier = normalizeText(req.query.tier || '전체');
    let data = await fetchAugments();

    if (champion) {
      data = data.filter((item) => item.champions.some((name) => name.includes(champion) || champion.includes(name)));
    }

    if (tier && tier !== '전체') {
      data = data.filter((item) => item.tier === tier || item.name.includes(tier));
    }

    res.json({ ok: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ ok: false, message: 'OP.GG 데이터를 가져오지 못했습니다.', detail: error.message });
  }
});

app.get('/api/current-champion', async (req, res) => {
  // Riot API 연결 전 임시 엔드포인트입니다.
  // 다음 단계에서 Riot Account API + Spectator API를 붙이면 됩니다.
  const nickname = normalizeText(req.query.nickname || '');
  res.json({
    ok: true,
    nickname,
    champion: null,
    message: '아직 Riot API 미연결 상태입니다. 현재 MVP에서는 챔피언명을 직접 입력해서 증강을 검색합니다.',
  });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
