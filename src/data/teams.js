// チームと選手データ。クラブ名・選手名はすべて架空。
import { MORE } from './names.js';
import { detail } from './roles.js';
import { carve } from './shape.js';
import { MAX, TOP_OV } from './limit.js';
import { RNG, hashStr, clamp } from '../core/math.js';

// pat: plain | stripes | hoops | halves | sash | sleeves | pin | check | band
const kit = (pat, c1, c2, shorts, socks, num) => ({ pat, c1, c2, shorts, socks: socks || shorts, num: num || null });

const N = (id, name, short, en, str, form, region, home, away) => ({ id, name, short, en, str, form, region, home, away, nation: true });
export const NATIONS = [
  N('jpn', '日本', '日本', 'JPN', 80, '3-3-1', 'jp', kit('pin', '#1d3fae', '#3f66dd', '#1a3696', '#1d3fae'), kit('plain', '#f5f5f2', '#1d3fae', '#f5f5f2')),
  N('bra', 'ブラジル', 'ブラジル', 'BRA', 90, '2-2-3', 'br', kit('sleeves', '#f7d117', '#118a45', '#2450b8', '#f4f4f0', '#118a45'), kit('plain', '#2450b8', '#f7d117', '#f4f4f0')),
  N('arg', 'アルゼンチン', 'アルゼンチン', 'ARG', 90, '2-3-2', 'es', kit('stripes', '#f6f7f8', '#7fbfe8', '#17181c', '#f6f7f8', '#17181c'), kit('plain', '#3a2f78', '#7fbfe8', '#3a2f78')),
  N('fra', 'フランス', 'フランス', 'FRA', 90, '2-3-2', 'fr', kit('plain', '#1c2a5e', '#e63a3a', '#f4f4f0', '#d7332f'), kit('plain', '#f4f4f0', '#1c2a5e', '#1c2a5e')),
  N('ger', 'ドイツ', 'ドイツ', 'GER', 86, '3-3-1', 'de', kit('band', '#f7f7f5', '#1a1a1c', '#1a1a1c', '#f7f7f5'), kit('plain', '#1f6b52', '#f7f7f5', '#1f6b52')),
  N('ita', 'イタリア', 'イタリア', 'ITA', 84, '4-2-1', 'it', kit('plain', '#1e63c4', '#f4f4f0', '#f4f4f0', '#1e63c4'), kit('plain', '#f4f4f0', '#1e63c4', '#1e63c4')),
  N('esp', 'スペイン', 'スペイン', 'ESP', 89, '3-3-1', 'es', kit('sleeves', '#cf1f2b', '#f3bf26', '#1c2c63', '#1c2c63', '#f3bf26'), kit('plain', '#f2e9c4', '#cf1f2b', '#f2e9c4')),
  N('eng', 'イングランド', 'イングランド', 'ENG', 88, '3-3-1', 'en', kit('plain', '#f7f7f5', '#20305f', '#20305f', '#f7f7f5'), kit('plain', '#c9232e', '#f7f7f5', '#f7f7f5')),
  N('ned', 'オランダ', 'オランダ', 'NED', 85, '2-2-3', 'nl', kit('plain', '#f36c21', '#17181c', '#f4f4f0', '#f36c21', '#17181c'), kit('plain', '#1e2f66', '#f36c21', '#1e2f66')),
  N('por', 'ポルトガル', 'ポルトガル', 'POR', 87, '2-3-2', 'br', kit('halves', '#b3202c', '#17724a', '#17724a', '#b3202c', '#f3cf4d'), kit('plain', '#f4f4f0', '#b3202c', '#f4f4f0')),
  N('bel', 'ベルギー', 'ベルギー', 'BEL', 83, '2-3-2', 'fr', kit('sash', '#c8202b', '#f3c62f', '#17181c', '#c8202b', '#17181c'), kit('plain', '#f3c62f', '#17181c', '#17181c')),
  N('cro', 'クロアチア', 'クロアチア', 'CRO', 83, '3-3-1', 'hr', kit('check', '#f7f7f5', '#d42a33', '#f7f7f5', '#2456a8', '#2456a8'), kit('check', '#22305c', '#2f58a8', '#22305c')),
  N('mar', 'モロッコ', 'モロッコ', 'MAR', 84, '4-2-1', 'ma', kit('plain', '#a81e2a', '#1c7a4c', '#1c7a4c', '#a81e2a'), kit('plain', '#f4f4f0', '#a81e2a', '#f4f4f0')),
  N('kor', '韓国', '韓国', 'KOR', 78, '3-3-1', 'kr', kit('plain', '#dd2a3b', '#17181c', '#17181c', '#dd2a3b'), kit('plain', '#f4f4f0', '#dd2a3b', '#f4f4f0')),
  N('usa', 'アメリカ', 'アメリカ', 'USA', 77, '2-3-2', 'en', kit('hoops', '#f7f7f5', '#c8303c', '#253a78', '#f7f7f5', '#253a78'), kit('plain', '#253a78', '#c8303c', '#253a78')),
  N('mex', 'メキシコ', 'メキシコ', 'MEX', 78, '2-2-3', 'es', kit('plain', '#0f7a4d', '#f4f4f0', '#f4f4f0', '#c5262f'), kit('plain', '#8a1f33', '#f4f4f0', '#8a1f33')),
  N('uru', 'ウルグアイ', 'ウルグアイ', 'URU', 85, '2-3-2', 'es', kit('plain', '#6fb1dc', '#17181c', '#17181c', '#17181c', '#17181c'), kit('plain', '#f4f4f0', '#6fb1dc', '#6fb1dc')),
  N('col', 'コロンビア', 'コロンビア', 'COL', 84, '3-3-1', 'es', kit('band', '#f5cf2b', '#c8242f', '#1f3a7a', '#c8242f', '#1f3a7a'), kit('plain', '#1f3a7a', '#f5cf2b', '#1f3a7a')),
  N('sen', 'セネガル', 'セネガル', 'SEN', 83, '2-2-3', 'af', kit('sash', '#f6f6f2', '#16804a', '#f6f6f2', '#f6f6f2', '#16804a'), kit('plain', '#16804a', '#f3d23c', '#16804a')),
  N('den', 'デンマーク', 'デンマーク', 'DEN', 83, '4-2-1', 'no', kit('sleeves', '#c31f33', '#f4f4f0', '#f4f4f0', '#c31f33'), kit('plain', '#f4f4f0', '#c31f33', '#c31f33')),
  N('nga', 'ナイジェリア', 'ナイジェリア', 'NGA', 82, '2-3-2', 'af', kit('check', '#1f9a55', '#17803f', '#f4f4f0', '#1f9a55', '#ffffff'), kit('plain', '#f4f4f0', '#1f9a55', '#1f9a55')),
  N('swi', 'スイス', 'スイス', 'SUI', 82, '3-3-1', 'de', kit('hoops', '#d42b36', '#b01c28', '#f4f4f0', '#d42b36', '#ffffff'), kit('plain', '#f4f4f0', '#d42b36', '#f4f4f0')),
  N('egy', 'エジプト', 'エジプト', 'EGY', 79, '3-2-2', 'ma', kit('halves', '#c4242f', '#8f1721', '#f4f4f0', '#17181c', '#ffffff'), kit('plain', '#f4f4f0', '#17181c', '#17181c')),
  N('aus', 'オーストラリア', 'オーストラリア', 'AUS', 77, '2-3-2', 'en', kit('sleeves', '#f2b72c', '#1b5b41', '#1b5b41', '#f2b72c', '#1b5b41'), kit('plain', '#1b5b41', '#f2b72c', '#1b5b41')),
];

const C = (id, name, short, div, str, form, home, away) => ({ id, name, short, div, str, form, region: 'jp', home, away });
export const CLUBS = [
  // 5部
  C('hir', 'ひるね商店街ナッパーズ', 'ひるね', 5, 38, '2-3-2', kit('hoops', '#f7efe2', '#8fb8a0', '#8fb8a0', '#f7efe2', '#3f5f50'), kit('plain', '#3f5f50', '#f7efe2', '#3f5f50')),
  C('dan', '団地サンデーズ', '団地', 5, 39, '3-3-1', kit('halves', '#c9b79a', '#a08a68', '#5a4a36', '#c9b79a', '#3d3123'), kit('plain', '#5f86b5', '#f5f5f2', '#5f86b5')),
  C('kam', '亀岩ロックタートル', '亀岩', 5, 40, '4-2-1', kit('check', '#5f7a3a', '#4c652c', '#3a4d22', '#5f7a3a', '#f3e9b8'), kit('plain', '#f3e9b8', '#4c652c', '#4c652c')),
  C('men', '麺横丁ヌードルズ', '麺横丁', 5, 41, '2-2-3', kit('pin', '#f6e3b4', '#c4452a', '#c4452a', '#f6e3b4', '#8f2b18'), kit('plain', '#c4452a', '#f6e3b4', '#8f2b18')),
  C('tan', '棚田カカシーズ', '棚田', 5, 42, '2-3-2', kit('stripes', '#e6d27a', '#8a6b2e', '#8a6b2e', '#e6d27a', '#4a3a18'), kit('plain', '#3c6e8f', '#e6d27a', '#3c6e8f')),
  C('hot', '蛍沢ランタンズ', '蛍沢', 5, 43, '3-3-1', kit('sash', '#1f3b3a', '#d6f05a', '#1f3b3a', '#d6f05a', '#d6f05a'), kit('plain', '#d6f05a', '#1f3b3a', '#1f3b3a')),
  C('yuz', '柚子の里シトラス', '柚子の里', 5, 44, '3-2-2', kit('sleeves', '#f4e04a', '#5a9a3a', '#5a9a3a', '#f4e04a', '#3a6a24'), kit('plain', '#3a6a24', '#f4e04a', '#3a6a24')),
  // 4部
  C('tet', '鉄橋レイルウェイズ', '鉄橋', 4, 50, '4-2-1', kit('band', '#8d2f2a', '#e6d3b0', '#3a3230', '#8d2f2a', '#ffffff'), kit('plain', '#e6d3b0', '#8d2f2a', '#8d2f2a')),
  C('iso', '磯ノ浜シーガルズ', '磯ノ浜', 4, 45, '2-3-2', kit('hoops', '#f5f5f2', '#2f8fc4', '#2f8fc4', '#f5f5f2', '#1c3d5a'), kit('plain', '#f0b429', '#1c3d5a', '#1c3d5a')),
  C('tak', '竹ノ森バンブーズ', '竹ノ森', 4, 47, '4-2-1', kit('stripes', '#3f9b4a', '#c9df5a', '#1f4a2a', '#3f9b4a', '#ffffff'), kit('plain', '#f5f5f2', '#3f9b4a', '#f5f5f2')),
  C('nek', '猫又坂ブラックキャッツ', '猫又坂', 4, 49, '2-2-3', kit('plain', '#1b1b1f', '#f29a2e', '#1b1b1f', '#f29a2e', '#f29a2e'), kit('plain', '#f29a2e', '#1b1b1f', '#1b1b1f')),
  C('yuk', '湯けむりFC', '湯けむり', 4, 46, '3-3-1', kit('band', '#e98aa0', '#ffffff', '#ffffff', '#e98aa0', '#7a2740'), kit('plain', '#7a2740', '#e98aa0', '#7a2740')),
  C('kit', '北風ペンギンズ', '北風', 4, 48, '3-2-2', kit('halves', '#1d2638', '#f5f5f2', '#1d2638', '#f2b632', '#f2b632'), kit('plain', '#7cc4e6', '#1d2638', '#1d2638')),
  C('tai', '大漁マグロ団', '大漁', 4, 51, '2-3-2', kit('sash', '#c62f38', '#f5f5f2', '#22386e', '#c62f38', '#f5f5f2'), kit('plain', '#22386e', '#c62f38', '#22386e')),
  C('rai', '雷坂サンダース', '雷坂', 4, 53, '2-2-3', kit('plain', '#f3cc27', '#2a2a2e', '#2a2a2e', '#f3cc27', '#2a2a2e'), kit('plain', '#2a2a2e', '#f3cc27', '#f3cc27')),
  // 3部
  C('hos', '星見台スターゲイザーズ', '星見台', 3, 56, '3-3-1', kit('pin', '#272d63', '#8f97e0', '#272d63', '#f3d35c', '#f3d35c'), kit('plain', '#f3d35c', '#272d63', '#272d63')),
  C('kir', '霧ヶ丘ミスト', '霧ヶ丘', 3, 57, '4-2-1', kit('hoops', '#c3cbd2', '#8b98a5', '#4a5560', '#c3cbd2', '#23292f'), kit('plain', '#4a5560', '#c3cbd2', '#4a5560')),
  C('kur', '黒鉄アイアンズ', '黒鉄', 3, 60, '3-2-2', kit('stripes', '#2a2d33', '#6b7480', '#2a2d33', '#d8562b', '#ffffff'), kit('plain', '#d8562b', '#2a2d33', '#2a2d33')),
  C('sak', '桜並木ブロッサム', '桜並木', 3, 58, '3-3-1', kit('sleeves', '#f2a7bd', '#c83f69', '#ffffff', '#f2a7bd', '#8f2447'), kit('plain', '#8f2447', '#f2a7bd', '#8f2447')),
  C('kaz', '風切ファルコンズ', '風切', 3, 61, '2-2-3', kit('sash', '#1f8a84', '#f5f5f2', '#123f42', '#1f8a84', '#f5f5f2'), kit('plain', '#f5f5f2', '#1f8a84', '#123f42')),
  C('yun', '夕凪サンセット', '夕凪', 3, 59, '2-3-2', kit('halves', '#e8652d', '#f2a93b', '#6b2145', '#e8652d', '#ffffff'), kit('plain', '#6b2145', '#f2a93b', '#6b2145')),
  C('oni', '鬼ヶ島オーガ', '鬼ヶ島', 3, 63, '3-2-2', kit('check', '#a32633', '#7d1b29', '#1c1c20', '#a32633', '#f2c14a'), kit('plain', '#1c1c20', '#a32633', '#1c1c20')),
  C('hyo', '氷見沢ホワイトウルフ', '氷見沢', 3, 62, '2-3-2', kit('band', '#eef3f6', '#4f8fb8', '#eef3f6', '#4f8fb8', '#22495f'), kit('plain', '#22495f', '#eef3f6', '#22495f')),
  // 2部
  C('sui', '翠嵐グリーンウィンド', '翠嵐', 2, 66, '3-3-1', kit('pin', '#0f6b46', '#2fa36f', '#ffffff', '#0f6b46', '#ffffff'), kit('plain', '#ffffff', '#0f6b46', '#0f6b46')),
  C('kin', '金獅子ライオンハーツ', '金獅子', 2, 69, '2-3-2', kit('sleeves', '#d9a321', '#5a2a1c', '#5a2a1c', '#d9a321', '#3a1a10'), kit('plain', '#5a2a1c', '#d9a321', '#5a2a1c')),
  C('sou', '蒼海ブルーオルカ', '蒼海', 2, 68, '4-2-1', kit('hoops', '#1a5fa8', '#123f78', '#0f2c56', '#1a5fa8', '#ffffff'), kit('plain', '#ffffff', '#1a5fa8', '#ffffff')),
  C('gur', '紅蓮フェニックス', '紅蓮', 2, 71, '2-2-3', kit('halves', '#d6312b', '#8f1d22', '#8f1d22', '#f0a030', '#f7d25a'), kit('plain', '#f0a030', '#8f1d22', '#8f1d22')),
  C('gin', '銀狼シルバーファング', '銀狼', 2, 70, '3-2-2', kit('stripes', '#d6dade', '#9aa3ab', '#30353b', '#d6dade', '#1c1f23'), kit('plain', '#30353b', '#d6dade', '#30353b')),
  C('shi', '白鷺ヘロンズ', '白鷺', 2, 67, '3-3-1', kit('sash', '#fafaf7', '#d43a4c', '#fafaf7', '#d43a4c', '#a01e33'), kit('plain', '#a01e33', '#fafaf7', '#a01e33')),
  C('sid', '紫電ボルテックス', '紫電', 2, 73, '2-3-2', kit('pin', '#5b2a8c', '#a06fd6', '#2b1547', '#5b2a8c', '#f3e14d'), kit('plain', '#f3e14d', '#5b2a8c', '#2b1547')),
  C('dai', '大地グランドベア', '大地', 2, 72, '4-2-1', kit('band', '#7a4a2a', '#e8c48a', '#3d2516', '#7a4a2a', '#ffffff'), kit('plain', '#e8c48a', '#3d2516', '#3d2516')),
  // 1部
  C('tei', '帝都ロイヤルズ', '帝都', 1, 78, '3-3-1', kit('plain', '#f7f7f4', '#b89443', '#f7f7f4', '#f7f7f4', '#8a6a22'), kit('plain', '#22264a', '#b89443', '#22264a')),
  C('ten', '天馬ペガサス', '天馬', 1, 80, '2-2-3', kit('sleeves', '#9fd4f2', '#ffffff', '#ffffff', '#9fd4f2', '#1f4d73'), kit('plain', '#1f4d73', '#9fd4f2', '#1f4d73')),
  C('sir', '不知火フレイム', '不知火', 1, 81, '2-3-2', kit('stripes', '#e24a1f', '#1d1b22', '#1d1b22', '#e24a1f', '#ffffff'), kit('plain', '#ffffff', '#e24a1f', '#ffffff')),
  C('ryu', '龍神ドラグーン', '龍神', 1, 83, '3-2-2', kit('check', '#0d5c54', '#0a4640', '#0a4640', '#d8b04a', '#e8c868'), kit('plain', '#d8b04a', '#0a4640', '#0a4640')),
  C('tsu', '月影ナイトメア', '月影', 1, 84, '3-3-1', kit('halves', '#25222e', '#4b4168', '#25222e', '#8f83c4', '#d9d2f2'), kit('plain', '#d9d2f2', '#25222e', '#25222e')),
  C('tor', '王虎タイガーロード', '王虎', 1, 86, '2-2-3', kit('hoops', '#f08a1d', '#26211c', '#26211c', '#f08a1d', '#ffffff'), kit('plain', '#26211c', '#f08a1d', '#26211c')),
  C('mus', '無双アルティマ', '無双', 1, 88, '2-3-2', kit('band', '#16161a', '#e3e3e6', '#16161a', '#e3e3e6', '#ffffff'), kit('plain', '#e3e3e6', '#16161a', '#16161a')),
  C('hao', '覇道エンペラーズ', '覇道', 1, 91, '3-3-1', kit('sash', '#7d1025', '#e0b64c', '#7d1025', '#e0b64c', '#f3d98a'), kit('plain', '#e9e4d6', '#7d1025', '#e9e4d6')),
];
// 海外の4リーグ。div は国内からの続き番号で、0=黒潮（アジア・太平洋） -1=太陽（南米・アフリカ） -2=王冠（欧州） -3=天空（世界一になると招かれる）
const W = (id, name, short, div, str, form, region, country, style, home, away) => ({ id, name, short, div, str, form, region, country, style, home, away, far: true });
export const FAR_CLUBS = [
  W('k1', '飛龍門ユナイテッド', '飛龍門', 0, 83, '2-2-3', 'cn', '中国', 'cannon', kit('hoops', '#c8202f', '#8f1420', '#c8202f', '#f2c230', '#f7d45a'), kit('plain', '#f2c230', '#8f1420', '#8f1420')),
  W('k2', 'モンスーン・エレファンツ', 'モンスーン', 0, 82, '4-2-1', 'th', 'タイ', 'wall', kit('sleeves', '#2b8f86', '#f4efe0', '#1d5f5a', '#2b8f86', '#f4efe0'), kit('plain', '#f4efe0', '#2b8f86', '#f4efe0')),
  W('k3', 'コモドベイ・リザーズ', 'コモド', 0, 81, '2-3-2', 'id', 'インドネシア', 'speed', kit('check', '#6b7f2a', '#4c5c1c', '#2f3a12', '#6b7f2a', '#ffffff'), kit('plain', '#f7f3e6', '#6b7f2a', '#6b7f2a')),
  W('k4', 'サンドローズFC', 'ローズ', 0, 85, '3-3-1', 'me', 'アラブ首長国連邦', 'zone', kit('sash', '#b8405c', '#f3e3cf', '#b8405c', '#f3e3cf', '#f3e3cf'), kit('plain', '#2f6f6a', '#f3e3cf', '#2f6f6a')),
  W('k5', 'シルクロード・キャラバン', 'キャラバン', 0, 84, '3-3-1', 'me', 'ウズベキスタン', 'pass', kit('band', '#2e5fa3', '#e9d3a1', '#2e5fa3', '#e9d3a1', '#f4e6c4'), kit('plain', '#e9d3a1', '#2e5fa3', '#2e5fa3')),
  W('k6', 'サザンクロス・ルーズ', 'ルーズ', 0, 87, '3-2-2', 'en', 'オーストラリア', 'all', kit('pin', '#103f36', '#f1c232', '#103f36', '#f1c232', '#f1c232'), kit('plain', '#f1c232', '#103f36', '#103f36')),
  W('k7', 'ピョルバダ・コメッツ', 'コメッツ', 0, 90, '2-3-2', 'kr', '韓国', 'speed', kit('halves', '#10224f', '#3fb6e0', '#10224f', '#3fb6e0', '#ffffff'), kit('plain', '#ffffff', '#10224f', '#10224f')),
  W('k8', 'ハロン・ジャンクス', 'ハロン', 0, 82, '2-2-3', 'vn', 'ベトナム', 'dribble', kit('stripes', '#2f9fa8', '#e7f3ee', '#1c5a60', '#2f9fa8', '#143f44'), kit('plain', '#143f44', '#e7f3ee', '#143f44')),
  W('k9', 'ガンジス・マハラジャズ', 'マハラジャ', 0, 83, '2-3-2', 'in', 'インド', 'zone', kit('pin', '#e8791f', '#f6d9a8', '#2a3f7a', '#e8791f', '#2a3f7a'), kit('plain', '#2a3f7a', '#e8791f', '#2a3f7a')),
  W('k10', 'ロングホワイト・フェザーズ', 'フェザーズ', 0, 84, '4-2-1', 'en', 'ニュージーランド', 'pass', kit('sash', '#17191c', '#e8ecef', '#17191c', '#17191c', '#ffffff'), kit('plain', '#e8ecef', '#17191c', '#e8ecef')),
  W('t1', 'カーニバル・ド・ソル', 'カーニバル', -1, 92, '2-2-3', 'br', 'ブラジル', 'dribble', kit('stripes', '#ffd42a', '#f0562b', '#1d7a4b', '#ffd42a', '#1d3d2b'), kit('plain', '#1d7a4b', '#ffd42a', '#1d7a4b')),
  W('t2', 'パンパス・ガウチョス', 'ガウチョ', -1, 90, '2-3-2', 'es', 'アルゼンチン', 'zone', kit('hoops', '#e9f2f7', '#5d9fc9', '#2a2a30', '#e9f2f7', '#2a2a30'), kit('plain', '#2a2a30', '#5d9fc9', '#2a2a30')),
  W('t3', 'アンデス・コンドルズ', 'コンドル', -1, 86, '4-2-1', 'es', 'ペルー', 'wall', kit('sash', '#f5f1e8', '#b3262e', '#f5f1e8', '#b3262e', '#7c1a20'), kit('plain', '#7c1a20', '#f5f1e8', '#7c1a20')),
  W('t4', 'ジャングル・オンサ', 'オンサ', -1, 87, '2-2-3', 'br', 'ブラジル', 'speed', kit('check', '#e0a21f', '#c4861a', '#2b2118', '#e0a21f', '#2b2118'), kit('plain', '#2b2118', '#e0a21f', '#2b2118')),
  W('t5', 'サバンナ・プライド', 'サバンナ', -1, 88, '2-3-2', 'af', 'ガーナ', 'cannon', kit('sleeves', '#b8481f', '#f0c04a', '#5a2413', '#b8481f', '#ffffff'), kit('plain', '#f0e2c0', '#5a2413', '#5a2413')),
  W('t6', 'ナイル・スフィンクス', 'ナイル', -1, 85, '3-2-2', 'ma', 'エジプト', 'pass', kit('band', '#e2c391', '#1f5b73', '#1f5b73', '#e2c391', '#1f3c4a'), kit('plain', '#1f5b73', '#e2c391', '#1f5b73')),
  W('t7', 'バオバブ・ドリーム', 'バオバブ', -1, 86, '3-3-1', 'af', 'セネガル', 'all', kit('pin', '#3d7a35', '#c6d94e', '#f4f0dc', '#3d7a35', '#f4f0dc'), kit('plain', '#f4f0dc', '#3d7a35', '#3d7a35')),
  W('t8', 'コーヒーベルト・トゥカン', 'トゥカン', -1, 87, '3-3-1', 'es', 'コロンビア', 'pass', kit('halves', '#4a2c1c', '#e35b2a', '#4a2c1c', '#f0c23a', '#ffffff'), kit('plain', '#f0c23a', '#4a2c1c', '#4a2c1c')),
  W('t9', 'カスバ・ファンタジア', 'カスバ', -1, 88, '2-2-3', 'ma', 'モロッコ', 'dribble', kit('check', '#1f5fa8', '#184a86', '#f2e6d0', '#1f5fa8', '#f2e6d0'), kit('plain', '#f2e6d0', '#1f5fa8', '#1f5fa8')),
  W('t10', 'キリマン・ジラフス', 'ジラフス', -1, 86, '3-2-2', 'af', 'タンザニア', 'zone', kit('check', '#e8b84a', '#9a5a22', '#5a3414', '#e8b84a', '#3a200c'), kit('plain', '#5a3414', '#e8b84a', '#5a3414')),
  W('o1', 'ロイヤル・クラウンズ', 'クラウンズ', -2, 95, '3-3-1', 'en', 'イングランド', 'all', kit('sleeves', '#f6f3ea', '#5b2d82', '#5b2d82', '#f6f3ea', '#5b2d82'), kit('plain', '#5b2d82', '#e7c65c', '#5b2d82')),
  W('o2', 'ソル・イ・トロ', 'トロ', -2, 94, '2-2-3', 'es', 'スペイン', 'pass', kit('halves', '#a71930', '#d9a22e', '#1c1c22', '#a71930', '#ffffff'), kit('plain', '#f3e6c0', '#a71930', '#f3e6c0')),
  W('o3', 'アイゼンヴォルフ', 'アイゼン', -2, 92, '2-3-2', 'de', 'ドイツ', 'cannon', kit('stripes', '#3a3f47', '#7d858f', '#1d2025', '#3a3f47', '#ffffff'), kit('plain', '#cfd5da', '#3a3f47', '#3a3f47')),
  W('o4', 'ルミエール・ド・ニュイ', 'ルミエール', -2, 91, '2-2-3', 'fr', 'フランス', 'speed', kit('pin', '#141a3a', '#f2d675', '#141a3a', '#f2d675', '#f2d675'), kit('plain', '#f2d675', '#141a3a', '#141a3a')),
  W('o5', 'マスケラ・ディ・フェッロ', 'マスケラ', -2, 90, '4-2-1', 'it', 'イタリア', 'wall', kit('sash', '#101113', '#b5172b', '#101113', '#b5172b', '#ffffff'), kit('plain', '#eceae4', '#b5172b', '#101113')),
  W('o6', 'フライング・ミルズ', 'ミルズ', -2, 88, '2-2-3', 'nl', 'オランダ', 'dribble', kit('band', '#f4f6f7', '#e8702a', '#24508f', '#f4f6f7', '#24508f'), kit('plain', '#24508f', '#e8702a', '#24508f')),
  W('o7', 'オーロラ・トロルズ', 'オーロラ', -2, 87, '3-3-1', 'no', 'ノルウェー', 'zone', kit('hoops', '#14463f', '#5fe0b0', '#14463f', '#5fe0b0', '#ffffff'), kit('plain', '#d8f7ea', '#14463f', '#14463f')),
  W('o8', 'ボスポラス・ガレオンズ', 'ガレオン', -2, 89, '2-3-2', 'tr', 'トルコ', 'cannon', kit('hoops', '#0f6f78', '#f2efe4', '#0f4a52', '#0f6f78', '#0a3338'), kit('plain', '#d6523a', '#f2efe4', '#0f4a52')),
  W('o9', 'ヴィスワ・ウィングズ', 'ヴィスワ', -2, 89, '3-2-2', 'pl', 'ポーランド', 'speed', kit('sleeves', '#f7f4f0', '#c4203c', '#c4203c', '#f7f4f0', '#c4203c'), kit('plain', '#c4203c', '#f7f4f0', '#c4203c')),
  W('o10', 'アズレージョ・カラベラス', 'カラベラ', -2, 91, '2-2-3', 'br', 'ポルトガル', 'dribble', kit('check', '#f3f6fa', '#2b62b8', '#2b62b8', '#f3f6fa', '#1a3f80'), kit('plain', '#1a3f80', '#f3f6fa', '#1a3f80')),
  // 天空リーグ: 歴史に名を残した7つのクラブ
  W('l1', '黎明オリジンズ', '黎明', -3, 94, '3-3-1', 'leg', '伝説', 'all', kit('plain', '#efe3c8', '#7a5a34', '#7a5a34', '#efe3c8', '#5a3f20'), kit('plain', '#5a3f20', '#efe3c8', '#5a3f20')),
  W('l2', 'オールド・サンダー', 'サンダー', -3, 95, '2-3-2', 'leg', '伝説', 'cannon', kit('sash', '#2c2f6b', '#ffe15a', '#2c2f6b', '#ffe15a', '#ffe15a'), kit('plain', '#ffe15a', '#2c2f6b', '#2c2f6b')),
  W('l3', 'グランド・マエストロ', 'マエストロ', -3, 95, '3-3-1', 'leg', '伝説', 'pass', kit('pin', '#1a1a1e', '#cfa84e', '#1a1a1e', '#1a1a1e', '#cfa84e'), kit('plain', '#f7f3e8', '#cfa84e', '#f7f3e8')),
  W('l4', '流星ミーティアズ', '流星', -3, 95, '2-2-3', 'leg', '伝説', 'speed', kit('halves', '#e2467a', '#5a37b8', '#2c1c66', '#e2467a', '#ffffff'), kit('plain', '#e9e2ff', '#5a37b8', '#5a37b8')),
  W('l5', '鋼のドレッドノート', '鋼', -3, 96, '4-2-1', 'leg', '伝説', 'wall', kit('hoops', '#5a6672', '#3c4650', '#262d34', '#5a6672', '#ffb54a'), kit('plain', '#ffb54a', '#262d34', '#262d34')),
  W('l6', '夢幻サーカス', '夢幻', -3, 96, '2-2-3', 'leg', '伝説', 'dribble', kit('stripes', '#f7f7f5', '#e23b3b', '#e23b3b', '#f7f7f5', '#1c1c22'), kit('plain', '#1f8f86', '#f7f7f5', '#1f8f86')),
  W('l7', '永遠のエテルナ', 'エテルナ', -3, 97, '2-3-2', 'leg', '伝説', 'zone', kit('band', '#fbfaf5', '#d9b23c', '#fbfaf5', '#fbfaf5', '#a07a18'), kit('plain', '#0f2a4a', '#d9b23c', '#0f2a4a')),
];
// チームの持ち味。選ぶチームで遊び方が変わる（効き目は sim/style.js）
export const STYLES = {
  all: { name: '万能', play: 'くせがなく、何でもこなす。迷ったらこのチーム', foe: '弱点が少ない。正面からの勝負になる' },
  speed: { name: '韋駄天', play: '足が速く、ばてにくい。スルーで裏へ走らせて置き去りにする', foe: '裏へ抜けるのが速い。前がかりは危ない' },
  pass: { name: 'つなぎ', play: 'パスが正確で切られにくい。つなぐほど「一蹴」が早くたまる', foe: '回されると「一蹴」が来る。早めに寄せたい' },
  cannon: { name: '大砲', play: 'シュートが重い。ほかのチームなら止められる20m前後からも狙える', foe: '遠くからでも打ってくる。止める準備を' },
  dribble: { name: 'かわし屋', play: '体を寄せられても失わない。「かわす」で何人も抜いていく', foe: '飛び込むと抜かれる。待って奪う' },
  zone: { name: '必殺', play: '「一蹴」がどんどんたまる。線を描く時間も長く、よく決まる', foe: '「一蹴」を何度も打ってくる。指で止める' },
  wall: { name: '鉄壁', play: '奪う力とキーパーが強い。守って、奪って、1点で勝つ', foe: '引いて守る。崩すまで辛抱がいる' },
};
const STYLE_OF = { jpn: 'pass', bra: 'dribble', arg: 'zone', fra: 'speed', ger: 'all', ita: 'wall', esp: 'pass', eng: 'cannon', ned: 'cannon', por: 'dribble', bel: 'zone', cro: 'pass', mar: 'wall', kor: 'speed', usa: 'all', mex: 'dribble', uru: 'wall', col: 'dribble', sen: 'speed', den: 'pass', nga: 'speed', swi: 'all', egy: 'zone', aus: 'cannon', hir: 'pass', dan: 'all', kam: 'wall', men: 'cannon', tan: 'zone', hot: 'dribble', yuz: 'speed', tet: 'wall', iso: 'speed', tak: 'wall', nek: 'dribble', yuk: 'pass', kit: 'wall', tai: 'cannon', rai: 'speed', hos: 'zone', kir: 'dribble', kur: 'wall', sak: 'pass', kaz: 'speed', yun: 'all', oni: 'cannon', hyo: 'speed', sui: 'pass', kin: 'cannon', sou: 'wall', gur: 'zone', gin: 'dribble', shi: 'pass', sid: 'speed', dai: 'wall', tei: 'all', ten: 'speed', sir: 'zone', ryu: 'cannon', tsu: 'dribble', tor: 'cannon', mus: 'all', hao: 'zone' };
export const ALL_TEAMS = [...NATIONS, ...CLUBS, ...FAR_CLUBS];
for (const t of ALL_TEAMS) t.style ||= STYLE_OF[t.id];
const BY_ID = new Map(ALL_TEAMS.map((t) => [t.id, t]));
export const teamById = (id) => BY_ID.get(id);

const NAMES = {
  jp: '佐藤 鈴木 高橋 田中 伊藤 渡辺 山本 中村 小林 加藤 吉田 山田 佐々木 山口 松本 井上 木村 林 斎藤 清水 山崎 森 池田 橋本 阿部 石川 山下 中島 石井 小川 前田 岡田 長谷川 藤田 後藤 近藤 村上 遠藤 青木 坂本 福田 太田 西村 藤井 金子 岡本 藤原 三浦 中野 原田 松田 竹内 小野 田村 中山 和田 石田 森田 上田 原 内田 柴田 酒井 宮崎 横山 高木 安藤 宮本 大野 小島 谷口 今井 工藤 高田 増田 丸山 杉山 村田 大塚 新井 小山 平野 藤本 河野 上野 野口 武田 松井 千葉 菅原 岩崎 桜井 久保田 木下 野村 松尾 菊地 市川 杉本 古川 島田 水野 桑原 早川 黒田 風間 氷室 鷹野 獅子堂 不破 神楽 雪村 鬼塚 龍崎 御影 九条 早乙女 鳴海 天城 相沢 秋山 天野 荒井 有馬 安西 五十嵐 伊勢 稲葉 岩田 植村 臼井 榎本 大石 大橋 大和田 岡崎 荻野 奥田 尾崎 片桐 香川 川口 川崎 神田 北川 北村 久保 熊谷 黒木 小池 小松 榊 佐伯 坂口 桜庭 沢田 篠原 柴崎 島津 白石 須藤 関口 瀬戸 高城 滝沢 竹中 立花 田辺 津田 土屋 堂本 戸田 富樫 中川 長尾 永井 成瀬 西野 新田 羽田 浜田 速水 樋口 日向 平田 広瀬 星野 本田 牧野 真田 三上 水島 南 三宅 向井 望月 森本 矢野 結城 若林 和久井 東雲 朝霧 神威 鳳 白鳥 蛇ノ目 百目鬼 小鳥遊 月見里 四十万 一ノ瀬 二階堂 三枝 五十川 八雲 十文字'.split(' '),
  br: 'カルヴァリョ モンテイロ ペレイラ アルヴェス テイシェイラ ノゲイラ バルボーザ カストロ リベイロ サントス モラエス ヴィエイラ ドゥアルテ ピニェイロ アゼヴェード コエーリョ フォンセカ ギマランイス マガリャンイス ネイヴァ オリヴェイラ キロガ サンパイオ タヴァレス ヴァスコンセロス シャビエル ザネッチ ブランダン'.split(' '),
  es: 'ガルシア モレーノ エレーラ カスティーヨ ベニテス ロハス アギーレ マルドナド ソリス ヴァルガス オルテガ キンタナ セラーノ パディージャ アコスタ バラガン カブレラ デルガド エスピノサ フエンテス グアルディオス イバーラ ヒメネオ レデスマ メンディオラ ナバレテ オソリオ パルマ レンドン サルダーニャ'.split(' '),
  fr: 'ルフェーヴル モロー デュボワ ガルニエ ルソー シャルパンティエ ブランシャール メルシエ フォンテーヌ マルシャン コリニョン ヴェルメール ルノワール ティボー アルノー ベルトラン クレマン ドゥラクロワ エティエンヌ フルニエ ジラール ユベール ジュベール ラフォン モンフォール ノワレ ペルティエ ロシュフォール'.split(' '),
  de: 'シュナイダー ホフマン ベッカー ヴァーグナー シュルツ ケラー リヒター ブラント フォークト ロート ハルトマン ヴィンター クラウゼ ジーゲル アイヒホルン ベルガー ディートリヒ エーベルト フリードリヒ グリム ヘルツォーク イェーガー クレーマー ランゲ メルテンス ノイベルト オットー ペーターゼン'.split(' '),
  it: 'ロッシ ビアンキ フェラーラ マリーニ コロンボ リッチ モレッティ バルビエリ サンティーニ ガッティ ロンバルディ カルーソ ヴィターレ ネーリ アマート ベルナルディ カッペッリ デルーカ エスポジート フィオーレ グレコ ランディ マンチーニ ネスポリ オルランド パガーノ リナルディ サルヴァトーリ'.split(' '),
  en: 'ウォーカー クラーク ベネット フォスター ハリソン ウェルズ マーシャル コールマン グラント ブルックス サリヴァン ホーキンス リード ウェスト アシュフォード バートン カーター ダルトン エリオット フレッチャー ギブソン ハミルトン ホロウェイ ケンドール ラングリー ミルズ ノーウッド パーカー ローリンズ ストーン'.split(' '),
  nl: 'ファンデル デヨンゲ フィッセル バッカー スミット ヤンセン マイヤー ムルデル ブラウ コスター ペータース ドライヤー フェルメール ホーホ ファンダイン ブーム デブール デフリース フロート ハーン イェリネク クラーセン ライテル モーレン オールト ポストマ ルッテン スホルテン'.split(' '),
  hr: 'ホルヴァト コヴァチ バビッチ マリッチ ユーリッチ クネジェ ペトロヴィ トミッチ ヴコヴ ラディッチ パヴリッチ グルギッチ ボジッチ ズリニ アンドリッチ ブランコヴ ツヴィタン ドラギッチ フィリポヴ ゴラン イヴァネツ ヤンコヴ クラリ ロヴリッチ マトシッチ ノヴォセル オレシッチ'.split(' '),
  ma: 'ベンアリ エルアミン ハッサニ ラシディ タジ ブアジズ ムラド ザヒル ナシリ カリム イドリシ サイーディ ファシ アラウィ アブデルカデル ベルカセム シャリーフ ダウード エルファシ ガザリ ハムディ イスマイリ ジャバリ ラムラニ マンスーリ ウアリ レザ トゥアティ'.split(' '),
  kr: 'キム・ソジュン イ・ドユン パク・シウ チェ・ハジュン チョン・ジホ カン・ミンジェ チョ・ウジン ユン・ソンホ チャン・ヒョヌ イム・テヤン ハン・ジュノ オ・セフン ソ・ドンハ シン・ヨンジェ ペ・ジュンソ アン・テジュン ホン・ソンミン クォン・ヒョンジュン ノ・スンウ ムン・ジェヒョン ソン・ギョンホ ユ・ドヒョン コ・ミンソク ナ・サンウ ト・ジェホ ピョ・ジンソ'.split(' '),
  af: 'アサンテ メンサー ボアテン オウス ディアロ ンジャイ サール トゥーレ カマラ アデバヨ オコエ エゼ バログン ンドゥール アコト ババトゥンデ チュクウ ディオップ エシエン ファイェ ギャン イロエ ジュマ コネ ラミネ ムサ ンゴマ オバフェミ'.split(' '),
  cn: 'リー・ウェイ ワン・ハオ チャン・ジュン リウ・ヤン チェン・ロン ヤン・ミン ジャオ・レイ ホアン・フェイ ジョウ・ジエ ウー・シン シュー・カイ スン・タオ マー・リン ホー・シン グオ・ペイ ガオ・ユエン リン・ジエ ルオ・ビン シエ・ハオ タン・ウェン ドン・チェン ユエン・ボー'.split(' '),
  th: 'ソムサク ワンチャイ ナロン プラチャ チャイヤ アヌチャ タナコーン スラポン カンポン ピチット サクダー ウィロート アピチャート ブンミー チャナロン ダムロン エカチャイ ジラユ クリッサダー マノップ ニラン パコーン'.split(' '),
  id: 'スラヤ プラトマ ウィジャヤ ハルトノ サントソ クスマ ラハルジョ ヌグロホ セティアワン マハルディカ ガルーダ アディプトラ アグン バユ チャンドラ ダルマワン エコ フィルマン グナワン インドラ ジョコ クルニアワン'.split(' '),
  me: 'アルナジャル アルハダド サルマーン カラム ラヒモフ ユスポフ カリモフ アルサイード ナセル ジャリール トゥルスノフ バラカート アブドゥル ダルウィーシュ ファルーク ハイダル イブラヒモフ ジャマール ハリーファ マフムード ノディロフ オスマーン'.split(' '),
  no: 'ハンセン ラーセン ベルグ ストランド ハウゲン リンドグレン エクルンド ソルベルグ ヘーゲン ダールマン ニーストレム ブラッテン アンデルセン ビョルク クリステンセン ダール エリクセン フォルスベリ グスタフソン ホルム イヴェルセン ヨハンセン クヌーセン ルンド'.split(' '),
  vn: 'グエン・ミン チャン・ロン レ・クアン ファム・ドゥック ホアン・ナム ヴォー・タイン ダン・フック ブイ・ソン ドー・ハイ ゴー・ティエン ズオン・キエン リー・バオ'.split(' '),
  in: 'シャルマ ヴェルマ チャウハン ラトール メータ ナイル レッディ バネルジー デサイ カプール マルホトラ パテル スィンハ ティワリ'.split(' '),
  tr: 'ユルドゥズ カヤ デミル シャーヒン チェリク アイドゥン オズデミル アルスラン ドアン クルチ コチ エルデム テキン ボズクルト'.split(' '),
  pl: 'ノヴァク コヴァルスキ ヴィシニェフ ヴォイチク カミンスキ レヴァンド ジェリンスカ シマンスキ ドンブロフ コズウォフ ヤブウォン マズル クラフチク ピョートロフ'.split(' '),
  leg: 'ドン・アルカサル サー・ウィンストン マエストロ・ベルナルド 雷電寺 カイゼル・ロートリンゲン バロン・ド・モンフィス エル・ファンタスマ 天竜寺 ラ・ペルラ イワン・グロズヌイ ジャガンナータ シャー・ジャハル 不動院 カピタン・ヴェントゥーラ ロード・アッシュベリー ムッシュ・ルナール 白虎隊士 ゼウシス 大和守 オーロ・ネグロ ヴァルカン・クロウ サー・ペンドラゴン 鬼神丸 グラン・トルメンタ'.split(' '),
};
const SKINS = { vn: [1, 1, 2], in: [2, 3, 3, 4], tr: [1, 1, 2], pl: [0, 0, 0, 1], leg: [0, 1, 1, 2, 3, 4, 5], cn: [0, 1, 1], th: [1, 2, 2, 3], id: [1, 2, 2, 3], me: [1, 2, 2, 3], af: [4, 5, 5], no: [0, 0, 0, 1], jp: [0, 1, 1, 2], kr: [0, 1, 1], de: [0, 0, 1, 4], it: [0, 1, 2], en: [0, 0, 1, 4, 5], nl: [0, 0, 1, 5], hr: [0, 0, 1], fr: [0, 1, 4, 5, 5], br: [1, 2, 3, 4, 5], es: [1, 1, 2, 3], ma: [2, 2, 3] };
export const SKIN_TONES = ['#f7d3b5', '#efbf98', '#d9a072', '#b87d4f', '#8a5a38', '#5f3b26'];
export const HAIR_COLORS = ['#1d1713', '#2b1d15', '#4a2f1d', '#8a5a2b', '#d8a94a', '#b8452a', '#c9ccd2', '#2f5fb8', '#d1477a', '#3f9b6a'];

// 8人の陣形。8番目の枠は、7人制だったころの陣形に足した1人（前のセーブの並びを、そのまま使えるように最後へ置く）
export const FORMATIONS = {
  // [役割, 横(-1..1), 縦(0=自ゴール 1=相手ゴール), 細かいポジション]
  '3-3-1': [['DF', -0.56, 0.24, 'CB'], ['DF', 0.56, 0.24, 'CB'], ['MF', -0.78, 0.53, 'WG'], ['MF', 0, 0.42, 'DM'], ['MF', 0.78, 0.53, 'WG'], ['FW', 0, 0.75, 'CF'], ['DF', 0, 0.2, 'CB']],
  '2-3-2': [['DF', -0.42, 0.22, 'CB'], ['DF', 0.42, 0.22, 'CB'], ['MF', 0, 0.38, 'DM'], ['MF', 0.55, 0.52, 'OM'], ['FW', -0.42, 0.7, 'AT'], ['FW', 0.36, 0.77, 'CF'], ['MF', -0.55, 0.5, 'OM']],
  '4-2-1': [['DF', -0.8, 0.27, 'SB'], ['DF', -0.27, 0.2, 'CB'], ['DF', 0.8, 0.27, 'SB'], ['MF', -0.38, 0.42, 'DM'], ['MF', 0.38, 0.55, 'OM'], ['FW', 0, 0.76, 'CF'], ['DF', 0.27, 0.2, 'CB']],
  '2-2-3': [['DF', -0.42, 0.22, 'CB'], ['DF', 0.42, 0.22, 'CB'], ['MF', -0.28, 0.41, 'DM'], ['FW', -0.75, 0.68, 'WG'], ['FW', 0, 0.76, 'CF'], ['FW', 0.75, 0.68, 'WG'], ['MF', 0.34, 0.54, 'OM']],
  '3-2-2': [['DF', -0.66, 0.25, 'SB'], ['DF', 0, 0.2, 'CB'], ['DF', 0.66, 0.25, 'SB'], ['MF', -0.32, 0.42, 'DM'], ['FW', -0.42, 0.7, 'AT'], ['FW', 0.38, 0.77, 'CF'], ['MF', 0.34, 0.55, 'OM']],
};
// 7人制のころの陣形の名前
export const OLD_FORM = { '2-3-1': '3-3-1', '2-2-2': '2-3-2', '3-2-1': '4-2-1', '2-1-3': '2-2-3', '3-1-2': '3-2-2' };
export const FORM_LABEL = { '3-3-1': 'バランス', '2-3-2': '正攻法', '4-2-1': '堅守速攻', '2-2-3': '超攻撃', '3-2-2': '中央突破' };

// 役割ごとの能力の偏り [速さ, 決定力, パス, ドリブル, 守備, GK]
export const BIAS = { GK: [-14, -30, -6, -22, -10, 6], DF: [0, -18, -3, -9, 9, -50], MF: [0, -3, 7, 5, -2, -50], FW: [6, 9, -3, 6, -18, -50] };
export const STAT_KEYS = ['spd', 'sht', 'pas', 'dri', 'def', 'gk'];
export const STAT_LABEL = { spd: '速さ', sht: '決定力', pas: 'パス', dri: 'ドリブル', def: '守備', gk: 'GK' };

const WGT = { GK: [0.05, 0, 0.1, 0, 0.05, 0.8], DF: [0.25, 0.02, 0.18, 0.1, 0.45, 0], MF: [0.2, 0.15, 0.35, 0.2, 0.1, 0], FW: [0.25, 0.4, 0.1, 0.25, 0, 0] }, OFF = { GK: 3, DF: 3, MF: 2, FW: 5 };
// 「体」を除いた総合。丸めない
export function base(p) { const s = p.st, w = WGT[p.pos]; let v = -OFF[p.pos]; for (let i = 0; i < 6; i++) v += s[STAT_KEYS[i]] * w[i]; return v; }
export function overall(p) { const v = base(p); return Math.min(TOP_OV, Math.round(p.st.phy == null || p.pos === 'GK' ? v : v * 0.9 + p.st.phy * 0.1)); }
const DARK = new Set(['jp', 'kr', 'cn', 'th', 'id', 'vn', 'in']); // 黒い髪が多い地域
// 小物: 1ヘッドバンド 2ゴーグル 3リストバンド 4長い肌着 5鼻の保護具 6ひざ当て（色は ACC）
export const ACC = ['#f4f4f0', '#17181c', '#ef4123', '#2f6fd0', '#f3c62f', '#3f9b6a'];
export const HAIRS = 18; // 髪型の数。10（そり上げ）だけは少なめにする
export function makeLook(r, region = 'jp') {
  const l = { skin: r.pick(SKINS[region] || SKINS.jp), hair: r.int(0, HAIRS - 1), hc: DARK.has(region) ? r.pick([0, 0, 0, 1, 1, 2, 3, 5]) : r.pick([0, 0, 1, 1, 2, 3, 4]), brow: r.int(0, 3), mouth: r.int(0, 2), h: r.range(0.94, 1.06), beard: r.chance(region === 'jp' ? 0.1 : 0.3) ? 1 : 0 };
  // 小物と体つきは、身長の細かい桁から決める（くじの回数を増やさず、能力の並びを変えないため）
  const u = (l.h * 9973) % 1, v = (l.h * 7919) % 1, w = (l.h * 6101) % 1; if (u < 0.3) { l.ac = 1 + Math.floor((u / 0.3) * 6); l.acc = Math.floor(v * ACC.length); }
  l.b = Math.round((0.95 + w * 0.12) * 100) / 100; if (l.hair === 10 && v < 0.6) l.hair = 3; return l;
}
export function makePlayer(r, { pos, str, region = 'jp', name, num }) {
  const st = {};
  STAT_KEYS.forEach((k, i) => { st[k] = Math.round(clamp(str + BIAS[pos][i] + r.gauss() * 4, 12, MAX)); });
  return carve({ name: name || randomName(r, region), num, pos, st, look: makeLook(r, region) });
}
const NUMS = { GK: [1], DF: [2, 3, 4, 5], MF: [6, 8, 7, 10], FW: [9, 11, 10, 7] };
const cache = new Map();
// チームの先発8人（決定的に生成されるので、毎回同じ顔ぶれになる）
export function squadOf(team) {
  if (team.squad) return team.squad;
  if (cache.has(team.id)) return cache.get(team.id);
  const r = new RNG(hashStr('sq-' + team.id));
  const names = r.shuffle(NAMES[team.region] || NAMES.jp);
  const used = new Set();
  const list = [['GK', 0, 0.03, 'GK'], ...FORMATIONS[team.form]].map(([pos, , , role], i) => {
    const num = [...NUMS[pos], 13, 14, 15, 16, 17, 18, 19].find((n) => !used.has(n));
    used.add(num);
    // エース番号は少し強い
    const ace = num === 10 || (pos === 'FW' && num === 9) ? 4 : 0;
    return detail(makePlayer(r, { pos, str: team.str + ace, region: team.region, name: names[i], num }), role);
  });
  cache.set(team.id, list);
  return list;
}
// クラブの固定の顔ぶれは NAMES だけから作り（並びを変えない）、ほかの選手は足した名前からも選ぶ
const ALL = Object.fromEntries(Object.entries(NAMES).map(([k, l]) => [k, [...l, ...(MORE[k] || [])]]));
export const randomName = (r, region = 'jp') => r.pick(ALL[region] || ALL.jp);

const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export function colorDist(a, b) {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b), rm = (r1 + r2) / 2;
  return Math.sqrt((2 + rm / 256) * (r1 - r2) ** 2 + 4 * (g1 - g2) ** 2 + (2 + (255 - rm) / 256) * (b1 - b2) ** 2);
}
export const luma = (h) => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
export const mainColor = (k) => (k.pat === 'stripes' || k.pat === 'halves' || k.pat === 'hoops' ? mix(k.c1, k.c2, 0.35) : k.c1);
export function mix(a, b, t) { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
// 色が近いときはアウェイ側が着替える
export function pickKits(home, away) {
  const h = home.home, hc = mainColor(h);
  const a = colorDist(hc, mainColor(away.home)), b = colorDist(hc, mainColor(away.away));
  return [h, a > 210 || a >= b ? away.home : away.away];
}
