/**
 * 和文の段落でも、sentence-splitter は開いた括弧が閉じるまで文を閉じない。書き手が閉じ忘れた開き括弧（「支払い方法（カードを現金に変えた。」）や、
 * 読み替え規定の「「人（」とあるのは」のように閉じを書かない引用の開き括弧があると、その後の段落の終わりまでの文が全部一文になる。
 *
 * 分割器は種類ごとに一つだけ開き、その種類の最初の閉じで閉じるので、最後の閉じより後にある開きが段落の終わりまで開いたまま残る。
 * その開きだけを同じ長さの括弧でない字に替える。閉じる組はそのまま。英文の段落の unclosed-bracket.ts と同じ手当て。
 *
 * 鉤括弧（「」『』）は含めない。段落をまたぐ会話や引用は次の段落まで閉じないのが書き方で、閉じない鉤括弧は書き損じとは限らない。
 */
const KINDS: readonly (readonly [string, string])[] = [
  ["(", ")"],
  ["[", "]"],
  ["{", "}"],
  ["（", "）"],
  ["［", "］"],
  ["｛", "｝"],
  ["【", "】"],
  ["〚", "〛"],
  ["《", "》"],
];
// 括弧でも句点でも空白でもない字。分割器は括弧と同じく、隣の語の一部として読む。
const PLAIN_MARK = "-";

const unmarkKind = (text: string, [open, close]: readonly [string, string]): string => {
  const lastClose = text.lastIndexOf(close);
  if (text.indexOf(open, lastClose + 1) < 0) return text;
  return text.slice(0, lastClose + 1) + text.slice(lastClose + 1).replaceAll(open, PLAIN_MARK);
};

/** 分割器が段落の終わりまで開いたままにする開き括弧を替えた文字列。長さは変わらない。 */
export const unmarkUnclosedJapaneseBrackets = (text: string): string => KINDS.reduce(unmarkKind, text);
