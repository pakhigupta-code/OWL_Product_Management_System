// Small JA -> EN dictionaries so catalog data can be stored in both languages (Option C).
// In production the LLM does this translation; here it is a lookup so the demo works offline.
// Anything not in the dictionary stays in Japanese (never invented).
const NAME = [
  ['防水防寒', 'Waterproof cold-weather '], ['防寒', 'Cold-weather '], ['レギンスジョガーパンツ', 'Leggings jogger pants'],
  ['ジョガーパンツ', 'Jogger pants'], ['カーゴパンツ', 'Cargo pants'], ['スラックス', 'Slacks'], ['ブルゾン', 'Blouson'],
  ['サポートシャツ', 'Support shirt'], ['サポートタイツ', 'Support tights'], ['ポロシャツ', 'Polo shirt'], ['Tシャツ', 'T-shirt'],
  ['シャツ', 'Shirt'], ['パーカー', 'Hoodie'], ['コート', 'Coat'], ['ポケッタブルベスト', 'Pocketable vest'], ['短丈ベスト', 'Short vest'],
  ['メッシュベスト', 'Mesh vest'], ['ハーネスベスト', 'Harness vest'], ['護救ベスト', 'Rescue vest'], ['ベスト', 'Vest'],
  ['つなぎ', 'Coverall'], ['ニッカ', 'Knickers'], ['細身超超ロング八分', 'Slim extra-long 8/10 pants'], ['溶接帽子', 'Welding cap'],
  ['レディース', "Ladies' "], ['パンツ', 'Pants'], ['長袖', 'Long-sleeve '], ['半袖', 'Short-sleeve '],
  ['ノータック', 'no-tuck'], ['ワンタック', 'one-tuck'], ['ツータック', 'two-tuck'], ['脇ゴム', 'side elastic'],
  ['胸ポケット有り', 'chest pocket'], ['胸ポケット有', 'chest pocket'], ['胸ポケット無', 'no chest pocket'], ['ツバ有り', 'with brim'],
  ['ハイネック', 'high neck'], ['モックネック', 'mock neck'], ['ハーフジップ', 'half zip'], ['裏ボア', 'fleece lined'],
  ['ストレッチ', 'stretch'], ['透湿', 'breathable'], ['脇アジャスト付', 'side adjuster'], ['ドライテックジャケット', 'Dry Tech Jacket'],
  ['ジャケット', 'Jacket'],
]
const COLOR = {
  'ブラック': 'Black', 'シルバーグレー': 'Silver gray', 'ネイビー': 'Navy', 'ミストブルー': 'Mist blue', 'キャメル': 'Camel', 'グレー': 'Gray',
  'ボルドー': 'Bordeaux', 'ブラウン': 'Brown', 'ホワイト': 'White', 'アーミー': 'Army', 'カーキ': 'Khaki', 'インディゴ': 'Indigo', 'ブルー': 'Blue',
  'ブルーグレー': 'Blue gray', 'モスグリーン': 'Moss green', 'パウダーブルー': 'Powder blue', 'ケンブリッヂブルー': 'Cambridge blue',
  'ストーングレー': 'Stone gray', 'ナイトネイビー': 'Night navy', 'チャコールグレー': 'Charcoal gray', 'ライトブラウン': 'Light brown',
  'ベージュ': 'Beige', 'オレンジ': 'Orange', 'レッド': 'Red', 'ダークグリーン': 'Dark green', '光蛍グリーン': 'Hi-vis green',
  '光蛍オレンジ': 'Hi-vis orange', '光蛍イエロー': 'Hi-vis yellow', '光蛍ピンク': 'Hi-vis pink', '杢グレー': 'Heather gray', 'イエロー': 'Yellow',
  'ローレルグリーン': 'Laurel green', 'リアルツリーカモ': 'Realtree camo', 'ロイヤルブルー': 'Royal blue', 'ダークブラウン': 'Dark brown',
  'カモフラグリーン': 'Camo green', 'カモフラグレー': 'Camo gray', 'バイオレット': 'Violet', 'アイボリー': 'Ivory', 'オリーブ': 'Olive',
}
const MATERIAL = [['ポリエステル', 'Polyester'], ['綿', 'Cotton'], ['ナイロン', 'Nylon'], ['ポリウレタン', 'Polyurethane'], ['レーヨン', 'Rayon'], ['アクリル', 'Acrylic'], ['％', '%'], ['・', ', ']]

export function enName(ja) {
  let s = String(ja)
  for (const [j, e] of NAME) s = s.split(j).join(e)
  return s.replace(/[（(]/g, ' (').replace(/[）)]/g, ')').replace(/、/g, ', ').replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ ,/g, ',').trim()
    .toLowerCase().replace(/^./, c => c.toUpperCase()).replace(/t-shirt/g, 'T-shirt')
}
export const enColor = ja => COLOR[ja] || ja
export function enMaterial(ja) {
  let s = String(ja || '')
  for (const [j, e] of MATERIAL) s = s.split(j).join(e)
  return s.replace(/([A-Za-z])(\d)/g, '$1 $2')
}
export const enSize = ja => String(ja || '').replace(/〜/g, '-').replace(/・/g, ', ')
