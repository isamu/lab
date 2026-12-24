# chaff ChangeLog

Newest first.

## 1.7.3 — 2026-12-25

`chaff test` works again with OpenAI: the default model was one OpenAI has shut down. `chaff compare` reads the number
spellings that 1.7.2 left out, such as 「1万2、3千円」 and an amount with a line break tag inside it, and reports a changed
unit also where the unit is known only from a word list. No rule changed. @chaffjs/lang-en moves to 0.61.0 and
@chaffjs/lang-ja to 0.63.0.

📦 [`chaffjs@1.7.3`](https://www.npmjs.com/package/chaffjs/v/1.7.3) ·
[`@chaffjs/lang-en@0.61.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.61.0) ·
[`@chaffjs/lang-ja@0.63.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.63.0)

### Judging with OpenAI

- With `ai_backend: openai` and no `ai_model`, `chaff test` ended in a 404, because `gpt-5` is shut down. The default is
  now `gpt-6.2-sol`, the replacement OpenAI names (#3432).

### Comparing

- 「1万2、3千円」 is 12,000 and 13,000 yen (#3431).
- A `<br>` between a number and its unit, currency or magnitude is read as one space: 「25,000<br>人」 and
  `2<br>million dollars`. A number behind a `<br>` is never joined to the one before. In a range next to a `<br>`, only the
  closing number takes the unit.
- The 「第2千」 of 「第2千葉ビル」 is number 2, not 2,000.
- A changed unit is reported where both units are known: 「25000世帯」 and 「25000GB」, `5 mg` and `5 kg`.
- One unit written in two ways is one fact: 「¥12,000」 and 「12,000円」, `$5` and `5 dollars`, `5%` and `5 percent`,
  「5分」 and `5 min`, 「3か月」 and 「3ヶ月」, 「5か所」 and 「5箇所」, 「20歳」 and 「20才」, `5 percent` and `5 per cent`.
  「世帯」 and 「戸」, or 「回」 and 「度」, stay two words.
- A rewrite that passed before can now exit 1, where a unit really changed.
- `chaff facts`, and `expect` in `chaff grade`, read numbers the same way. An `absent` entry of 「12,000円」 now also
  finds 「¥12,000」.
- The JSON of `compare` and `facts` has one more field, `unit`, for a number whose unit only a word list knows. The
  number's `text` then shows the unit too. `key` is unchanged.
- Not covered: units that differ only in case (`mM` and `mm`), a changed unit where a word is not in the lists
  (`5 widgets` and `5 gadgets`), may be no unit (`5 day students`, and `5 min`, where `min` may mean minimum) or where
  one is the start of the other (the number in `5 kW` and `5 kWh`, since `kW·h` is also `kWh`), and 「2、3<br>万円」 as
  one amount. Of 「十二、三人」 only the 3 is read, as before: 「十二、」 may also be item 12 of a list.

## 1.7.2 — 2026-12-24

`chaff compare` reads the number spellings that 1.7.1 left out: 「2万5千円」 is one amount, and "between 2 and 3 minutes",
「2、3分」 and 「二〜三分」 are ranges. No rule changed. @chaffjs/lang-en moves to 0.60.0 and @chaffjs/lang-ja to 0.62.0.

📦 [`chaffjs@1.7.2`](https://www.npmjs.com/package/chaffjs/v/1.7.2) ·
[`@chaffjs/lang-en@0.60.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.60.0) ·
[`@chaffjs/lang-ja@0.62.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.62.0)

### Comparing

- An amount of several magnitudes is one number (#3429): 「2万5千円」, 「3億1143万余円」 and 「2百名」, also over a wrapped
  line, and equal to 「25,000円」 and the like.
- Both ends of more ranges have their unit and magnitude: "between 2 and 3 million dollars", "2bn to 3bn dollars",
  「2、3分」, 「二〜三分」, 「二十〜三十万円」 and 「2〜3万5000円」.
- "2bn dollars", "2bn in euros" and "2bn (US dollars)" are read with their magnitude and currency.
- An amount changed to the same amount in another currency is reported, also where the currency is not read as a unit:
  "2 billion pesos" and "2 billion rupees".
- A rewrite that passed before can now exit 1, where a magnitude, a unit or a currency really changed.
- `chaff facts`, and `expect` in `chaff grade`, read numbers the same way: 「1万2000円」 is one fact, where it was two. An
  `expect` entry that relied on the two needs a change.
- Not covered yet: 「1万2、3千円」, 「十二、三人」, and an amount with a line break tag inside it. Where neither of two
  units is read (「2万5千世帯」, 「25000GB」), the change of unit is not reported.

## 1.7.1 — 2026-12-24

`chaff compare` no longer passes a number whose magnitude or unit changed. "$2 million" rewritten as "$2 billion" was
reported with nothing dropped, because the magnitude was not part of the number. No rule changed. @chaffjs/lang-en
moves to 0.59.0 and @chaffjs/lang-ja to 0.61.0.

📦 [`chaffjs@1.7.1`](https://www.npmjs.com/package/chaffjs/v/1.7.1) ·
[`@chaffjs/lang-en@0.59.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.59.0) ·
[`@chaffjs/lang-ja@0.61.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.61.0)

### Comparing

- A number is read with its magnitude and its unit in many more spellings (#3427): with letters ($2M, $2bn), in bold, over
  a line break, with a full-width digit or a no-break space, and at both ends of a range ($2–3 million, 「2〜3万円」).
- The same amount written another way is no longer reported as dropped: $2 million and $2,000,000, 「2〜3万円」 and
  「2万〜3万円」.
- A rewrite that passed before can now exit 1, where a magnitude or a unit really changed.
- In `compare --json` and `facts --json`, the `key` of such a number is the whole amount, and its `text` includes the
  magnitude.
- Not covered yet: "between 2 and 3 minutes", 「2、3分」, 「二〜三分」, 「2万5千円」 and 「2百名」.

## 1.7.0 — 2026-12-24

Two new rules and many fixes from reading real documents in isamu/chaff-corpus. particle-slip reports a Japanese
particle that no word takes, and self-name-mismatch reports a rule document that calls itself by another word than its
title's. A rule file can now keep its level with `keep_severity` when placement is re-measured. Fixes cover misses that
a machine can decide, and fewer false positives for English acronyms, English agreement, name variants and the distance
between a Japanese topic and its predicate. `chaff compare` no longer hides a lost number behind an unrelated one, and
takes fewer words for names. @chaffjs/lang-en moves to 0.58.0 and @chaffjs/lang-ja to 0.60.0.

📦 [`chaffjs@1.7.0`](https://www.npmjs.com/package/chaffjs/v/1.7.0) ·
[`@chaffjs/lang-en@0.58.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.58.0) ·
[`@chaffjs/lang-ja@0.60.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.60.0)

### New rules

- particle-slip reports a Japanese particle that no word takes: an object marked with を that no verb takes
  (「英語を会話ができる」, #3338), a heading's について without its に (「料金ついて」, #3341), and a stray に between a
  predicate and こと (「重要であるにことに」, #3358).
- self-name-mismatch reports a rule document that calls itself by another word than its title's (本規則 in a 賃金規程,
  #3348).

### Comparing and rewriting

- compare reads the number that opens a range with the unit of its end, so a lost 「2〜3分」 no longer passes because
  「2斤」 stands elsewhere (#3424). The `key` of such a number in `--json` gains its unit.
- compare does not take a word that only opens a sentence for a name when the other document writes it in lower case
  (#3419), and its marks and last line agree with the exit status when changes are allowed (#3421).
- fix-plan --all-ai-signs no longer calls a text done because no rule fired: it says to read it and decide (#3420).
- 営業日 is one unit: 3営業日 and 三営業日 are the same quantity (#3422).

### Rule placement

- Placement was re-measured; the new `keep_severity` field keeps agreement-slip at warning (#3347).
- Judged precision was re-measured; max-kanji-continuous's spent `precision_hold` is dropped (#3360).

### Fewer misses

- agreement-slip reports:
  - a verb not in its plain form after a modal (will sent, #3321);
  - a plural verb after one of / each of as the subject (#3324);
  - be able with no to before its verb (#3327);
  - an irregular past form after have, did or to (had went, #3339);
  - a third-person verb after an inverted modal and its subject (Should GitHub amends, #3379);
  - of after a number word before a bare noun (a few million of jobs, #3380);
  - a singular verb after a plural subject (Graduation criteria is, #3386);
  - a set phrase without its the (in absence of a patch, #3397), and of after a deadline (no later than 30 days of the
    start date, #3398);
  - a comma between the subject and its modal (Each party, may end, #3400), right after and before the last name (Python
    and, Django, #3401), or left out after an example that follows the subject (#3418);
  - both before three things (#3402), two sentences joined by commas around however (#3403), and a run-in list item with
    no semicolon before it (#3404);
  - a mismatch past a number compound (a two-day trips, #3414), and in table cells (#3415).
- particle-slip reports a missing と in とする (「問題されていない」, #3394) and a missing の between a particle and a noun
  (「前項まで定めによらず」, #3395).
- latin-abbreviation-form reads a.k.a., a.m., U.S. and the like, and table cells (#3413).
- phone-number-variant reports one number grouped two ways (#3417).
- redundant-expression reports a quantity limited twice (within 30 days or less, 最低2名以上, #3412).
- dangling-reference reads the 号 a regulation lists under its 項 (#3345).
- known-misspelling reports ない followed by ず (ならないず, #3352).
- number-style-consistency reads every number of a series a name word opens (#3330), and compares a numbered term with
  its numeral evened out (#3356).
- orthographic-variant reads a phrasal verb spelled as its noun and a number word hyphened to hundred (#3359), and a
  compound spaced once where the document hyphens it before its noun (#3390).
- name-variant reports a link label written with other spaces (#3346), and a lower-case command name capitalised once
  inside a sentence (#3391).
- redundant-expression reads "hereinafter ... below" (#3329).
- range-notation-consistency reads ranges opened by from or between and closed by a mark (#3350).
- missing-space-after-comma reads a colon set tight after an abbreviation (ex.:by, #3382).
- heading-numbering-mix reads a stretch of headings whose digits change width (#3383).
- empty-section reads a lead-in left unfinished at a colon before the next heading (#3384).
- list-item-form-mix reads a gerund with its object among imperative items (#3355), and Own with no possessive before it
  as a verb (#3385).
- undefined-term reads a placeholder the document's table of placeholders does not list (#3387), and a plural name word
  no longer hides its singular (Terms and Renewal Term, #3353).
- table-row-overflow reads the one row of a table that stops short of the columns (#3388).
- undefined-acronym counts the acronym after a prefix in capitals (NON-COGS, #3343).

### Fewer false positives

- undefined-acronym reads as not an unexplained acronym:
  - AM/PM after a clock time with seconds (#3334), the rows of a two-column list of abbreviations (#3335), the compass
    point that ends a street (#3336), ASAP as an everyday word (#3337), and letters that shorten a name written in full
    (#3340);
  - a linked video's title followed by its running time (#3364), DAC and SOFOM after a company's name, ASOF as a SQL
    keyword and OG as a cited gazette (#3366), a quoted label cut from a quoted word (#3369), a hyphenated word in
    capitals the document writes in lower case (#3370), a joiner on its own line inside a title in capitals (#3372),
    series letters between a publisher and a report number (#3373), two acronyms joined by a hyphen where the paragraph
    writes them as a pair (#3374), a chemical group after a bond (#3375), a department code above an address's postcode
    line (#3376), "X" shall have the meaning … as a definition (#3377), and a defined name in a bracket that goes on with
    and, with its plural (#3378);
  - an entry explained under a hanging indent (#3405), a short name whose letters take a small word of the full name
    (#3406), a legal form after one written with dots (#3407), square brackets nested in round ones as an expansion
    (#3408), and letters a where clause defines (#3409);
  - capitals after a capitalised word and a dot (Harbour.QPV, #3410), a table row that writes out the parts of a
    variable's name (#3411), and the capitals of a name spelled in mixed case more often (#3416).
- agreement-slip leaves a verb after "some of those" (Some of those had nothing to report) and "a thumbs up" alone
  (#3423).
- topic-predicate-distance stops counting at 〜ますが before a の phrase as a new topic (#3328), a passive 〜され before
  a subject set off by a comma (#3332), 〜は名詞で、 before a subject the final predicate follows at once (#3333), an
  adverb spelt over two words (事実上は, #3362), a value led by a prefix in a row of topics (計1億円, #3363), a question put
  to someone, words reported with とか, 〜という中で and a reading table (#3365), 〜が before a topic made of a quoted clause
  or a noun a question narrows (#3367), a noun with で before a request and 〜というもので before a new topic (#3368), and
  a continuing form before a new topic or subject (#3371), 〜であることにかんがみれば before a new topic and a final subject
  (#3396), and 〜ますが before a passive said of a noun with も (#3399).
- name-variant leaves a title or maker in a list of works (#3342), reads Ranch as a place word and place names in
  headings (#3344), and leaves a name in a list of names with years (#3389).
- orthographic-variant leaves cited and statute titles to their authors, and tells からみて and compound verbs apart
  (#3331).
- max-kanji-continuous reads a dated notice's 付, a name after NPO, a body a document sets up (#3326), a statute name with
  上, an organisation with a head title, and a term defined in brackets (#3351).
- article-sound leaves a headword named by the letter A (#3319).
- numbering-gap reads an "and" step set one space before its capital (#3320).
- all-caps-shouting leaves a capital label after a list item's first word (#3322).
- doubled-punctuation reads ".," after a section number as doubled (#3323).
- no-doubled-joshi reads 同好の士 as one set word (#3349).
- max-ten does not count commas after single bare verbs in a row (#3354).
- number-without-unit reads a bare number glossed in brackets in another unit (#3357).

## 1.6.1 — 2026-12-22

Fixes from reading real documents in isamu/chaff-corpus: misses that a machine can decide are now reported (an English
run of sections that ends past the document, an unclosed bracket in a table cell, a few known wrong phrases and
headings with a misspelling), and fewer false positives for English acronyms, the distance between a Japanese topic
and its predicate, and the の of 別の. @chaffjs/lang-en moves to 0.56.1 and @chaffjs/lang-ja to 0.59.1.

📦 [`chaffjs@1.6.1`](https://www.npmjs.com/package/chaffjs/v/1.6.1) ·
[`@chaffjs/lang-en@0.56.1`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.56.1) ·
[`@chaffjs/lang-ja@0.59.1`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.59.1)

### Fewer misses

- dangling-reference reads the end of an English run of sections written with "through" ("Sections 1 through 9") and
  reports it when the document has no such section (#3306).
- unbalanced-bracket pairs the brackets of each table cell (#3307).
- nonstandard-word reports "first-come, first-serve" and "regardless if" (#3308).
- misconversion and known-misspelling read headings (#3309).
- orthographic-variant compares katakana spellings in headings (#3310).
- idiom-misuse knows 「有無に問わず」 and similar forms, and reads headings (#3311).
- redundant-expression knows 「明確に明記」 (#3312).
- humble-for-others knows more ご〜してください forms (「ご参照してください」) and now runs in technical documents (#3313).

### Fewer false positives

- undefined-acronym:
  - reads letters whose full name stands before a bracket that holds a little more than the letters (a number, a short
    prefix, a defined short name, more words after a comma), or two names paired across a slash (#3292);
  - leaves capitals that are not an acronym: an article in a capitalised heading, a street's compass point before the
    city, a product name the document also writes in mixed case, and the word LOGO (#3293).
- topic-predicate-distance stops counting where brackets, a row of topics each with its value, 〜とされ、, a clause with
  a topic of its own, a question about the topic, a restated topic, or a polite reason before a request close the
  topic's clause (#3294).
- no-doubled-joshi does not count the の of 別の as a nesting link (#3295).

## 1.6.0 — 2026-12-19

Two new signs of generated blog posts: an opening that guesses what the reader has met, and a Japanese summary that
opens by defining its topic again. Most of the release is fewer false positives, found by judging the corpus's
unjudged findings rule by rule: brackets, references and definitions in statutes and guidelines, long kanji runs,
agentless passives, the distance between a Japanese topic and its predicate, English acronyms, capitals, numbers and
numbering. @chaffjs/lang-en moves to 0.56.0 and @chaffjs/lang-ja to 0.59.0.

📦 [`chaffjs@1.6.0`](https://www.npmjs.com/package/chaffjs/v/1.6.0) ·
[`@chaffjs/lang-en@0.56.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.56.0) ·
[`@chaffjs/lang-ja@0.59.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.59.0)

### New

- cold-open reports a blog post whose first sentence guesses what the reader has met ("If you have ever ..., you have
  probably ...", 「〜を使っていると、〜に迷うことがあります」). In blog posts this one shape is enough; elsewhere the opening
  still needs the level's count of shapes (#3260).
- closing-cliche reports a Japanese blog post whose まとめ or おわりに opens by defining the topic again
  (「〜は、〜ための仕組みです」) (#3264).

### Fewer false positives

- agentless-passive leaves passives that say where to read something ("outlined in", "can be found on"), states
  ("designed to", "scheduled to", "known as", "committed to doing"), 見受けられる and 受賞される, the writer's forecast
  予想される and the state 置かれている, and what a rule or a register holds (こととされている, 施行される, 登録されている)
  (#3254, #3255, #3256, #3257, #3258).
- topic-predicate-distance stops counting where the topic gets its own predicate in the sentence's first clause: a
  contrast before a new topic, parallel clauses each with a topic, なる before a new topic, a cleft, a hedge or a question
  about the topic, and the same topic said again (#3261).
- rule-of-three does not report two lists when one of them holds only bare names (#3253).
- unbalanced-bracket and bracket-nesting do not count the opening bracket a statute's rereading clause quotes
  (「「取締役会」とあるのは「「清算人会」と), nor the open face of a kaomoji (#3259). bracket-nesting reads a speech
  reopened with 「 at each paragraph as one quotation, and leaves out an item number in brackets and the quotes inside a
  cited title with its date and address (#3262).
- dangling-reference leaves an article that belongs to another document: one cited by its promulgation number, one
  joined to such an article in the same sentence, one inside an excerpt, and a chapter in a document that has none
  (#3263).
- duplicate-definition compares definitions within each instrument of a page that holds two, and leaves a definition in
  a law's text set out under its address and a term that only takes up the word before it (これに付随する活動) (#3279).
- max-kanji-continuous leaves names the text shows to be names (official names closed by words of law, 「〜との名称」, a
  budget item after （項）, a byline, an addressee list), entries of a numbered reference list, and a table flattened
  into one sentence (#3280).
- sasete-itadaku does not count what speakers say in minutes recorded under each speaker's name (#3266).
- max-ten does not count the commas before a numbered item, between quotations that each carry a note, between cited
  articles, or in a row of verbs of one form (#3288).
- repeated-sentence-ending does not report a run that is over the limit only by going across list items or table rows
  whose line breaks were lost, nor a run of numbered notes (#3290).
- orthographic-variant compares 〜ことなく apart from the adjective 無い (#3278), and をもって read as 以て, the suffix 産,
  措く and, in legal genres, 債務の引受け and 債務引受 apart from the words they resemble (#3289).
- undefined-acronym leaves an instrument cited by year and number (SI 2013/3134), a lettered label (Regulation CC), an
  era after a year, a search operator, a catalogue number, a row of a list of abbreviations, and letters used only
  inside a name the document defines. JPG is a common acronym (#3286).
- all-caps-shouting leaves a comma list of names, SQL statements, roman-numeral symbols, a caption with a year, and a
  warranty disclaimer (#3284).
- article-sound reads UUIDv7 and a lone letter (an n-1 cluster) by their letters, and leaves enzyme names and an "a"
  before a plural (#3285).
- name-variant leaves a form inside a cited title, two spellings listed side by side, a name joined with "&", and
  capitals that spell the acronym in the next bracket (#3283).
- use-before-definition reads an index of defined terms as an index, and a name explained where it stands as defined
  there (#3282).
- numbering-gap finds the number before in the running text: an item inside a line, an unread label, a wrapped
  reference, and an outer list that resumes (#3281).
- number-style-consistency leaves factors, rates, signed figures and numbered names ("Category 4"), and reads a comma
  that starts at five digits as one style (#3271).
- unused-definition leaves a definition inside someone's quoted words (#3287).
- doubled-word leaves "its a" to homophone-slip and reads さてさて and 行け行け as one word (#3269).
- unknown-word knows circa, gajillion and the words of a few fixed Latin phrases (#3268).
- latin-spacing and no-mixed-desumasu read a footer that names a licence and its version as a licence notice, with or
  without a URL (#3270).

### Fewer misses

- unknown-word reports a four-letter word that is a word the document writes elsewhere with two letters swapped (slio
  beside silos) (#3268).

## 1.5.3 — 2026-12-18

max-ten reads longer English lists as lists: numbered items joined by semicolons, and series whose items run on past a
few words. unprompted-denial reports two denials in a short English text. @chaffjs/lang-en moves to 0.55.3;
@chaffjs/lang-ja stays at 0.58.1.

📦 [`chaffjs@1.5.3`](https://www.npmjs.com/package/chaffjs/v/1.5.3) ·
[`@chaffjs/lang-en@0.55.3`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.55.3)

### Fewer false positives

- max-ten counts each part of a numbered list joined by semicolons on its own: the words that lead into the list, the
  first item, and what follows a semicolon inside an item ("; unless ..."). In running prose a semicolon before a
  proviso still does not cut the sentence (#3238).
- max-ten does not count the commas of a series whose items, or whose last item, run on ("insurance, medical, welfare,
  fringe or other benefits of any kind"; "of appointing ..., of fixing ..., and of filling ..."; "shall not adopt any
  rule, enter into any lease, or settle any claim"), where the commas that list are most of the sentence's. Nor does it
  count those around an amendment detail (", as amended,") (#3239).

### Fewer misses

- unprompted-denial reports two denials in an English text where they pass the rule's share limit, not only three, and
  reads "I am not a ..." and "I'm not a ..." as denials. Japanese still needs three (#3240).

## 1.5.2 — 2026-12-18

max-ten reads more of an English sentence's commas as list or citation punctuation rather than clause commas:
inline numbered items, series of verbs or adjectives, quotations in single quotes, and the date and role details of a
named instrument. One more Japanese closing phrase counts as a closing exhortation. @chaffjs/lang-en moves to 0.55.2
and @chaffjs/lang-ja to 0.58.1.

📦 [`chaffjs@1.5.2`](https://www.npmjs.com/package/chaffjs/v/1.5.2) ·
[`@chaffjs/lang-en@0.55.2`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.55.2) ·
[`@chaffjs/lang-ja@0.58.1`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.58.1)

### Fewer false positives

- max-ten does not count the commas right before the items of a list numbered inside a sentence ("(i) ..., (ii) ...,
  and (iii) ..."), when the labels run on and those commas are most of the sentence's commas; a lone label
  ("clause (iv)") stays a reference (#3232).
- max-ten does not count the commas of a row of single verbs of one form whose last item carries its object, nor of
  four or more coordinate adjectives before one noun (#3234).
- max-ten does not count the commas inside a quotation in straight single quotes, nor those that set off a date or a
  party's role after a named instrument ("the Agreement, dated as of May 4, 2017, among the Bank, as agent, and")
  (#3235).

### Fewer misses

- closing-exhortation counts a Japanese closing that invites the reader to experience something (経験してみてください,
  体験してみてください); an operation step such as 一度確認してみてください is still not counted (#3233).

## 1.5.1 — 2026-12-17

max-ten, which counts English commas since 1.5.0, counts each enumerated item on its own when a sentence joins items
with semicolons, so contract and statute lists no longer read as one long sentence. @chaffjs/lang-en moves to 0.55.1;
@chaffjs/lang-ja stays at 0.58.0.

📦 [`chaffjs@1.5.1`](https://www.npmjs.com/package/chaffjs/v/1.5.1) ·
[`@chaffjs/lang-en@0.55.1`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.55.1)

### Fewer false positives

- max-ten cuts an English sentence at a semicolon followed by an enumerator ((ii), (b), (3), optionally after and/or)
  or by an opening quotation (a statute's definitions) and counts each piece; a proviso ("; provided, however, that")
  is not cut (#3230).

## 1.5.0 — 2026-12-16

Three new checks on figures (a part's share, a difference or multiple, a company's anniversary), one on Japanese
honorifics, and max-ten now counts English commas. A rule can be turned off for one language of a document group, so
English documents no longer decide where a rule runs on Japanese ones. Many false positives and misses on AI-written
text are fixed. Both language packages move: @chaffjs/lang-ja 0.58.0 and @chaffjs/lang-en 0.55.0.

📦 [`chaffjs@1.5.0`](https://www.npmjs.com/package/chaffjs/v/1.5.0) ·
[`@chaffjs/lang-ja@0.58.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.58.0) ·
[`@chaffjs/lang-en@0.55.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.55.0)

### New rules

- part-share-mismatch reports a part's share that its part and whole do not give (#3206).
- derived-figure-mismatch reports a difference or a multiple that its two values do not give (#3210).
- honorific-for-own-side reports an honorific used for the writer's own side (弊社の担当者がお越しになります) (#3204).
- bold-label-list reports bold-statement paragraphs beside a labelled list (#3205).

### Rules that check more

- max-ten counts the commas of an English sentence; the commas of a series, of listed nouns and inside quotations or
  brackets are not counted (#3223).
- elapsed-years-mismatch counts the writer's own anniversary from the founding year (#3211).
- unfilled-placeholder reads a blank left in a mail's subject line (#3213).
- contrast-framing counts reframes written without "not" (#3212).
- closing-exhortation counts one cheering line in a blog post's last paragraph (#3207).
- email-stock-courtesy counts "I hope you are well" and the valued-customer close (#3208).
- honesty-marker counts は正直 before the predicate it qualifies (#3219).

### Fewer false positives

- agentless-passive leaves English conditional clauses and comparisons after an adjective (#3203), state participles
  and 's for has (#3215).
- total-mismatch reads a total's percentage within the rows as a ratio, not a sum (#3214).
- date-format-consistency compares repeated timestamps apart from prose dates (#3218).
- section-length-uniformity counts a section's code listings toward its length (#3220).
- concrete-evidence-density counts numbers written out in words (#3221) and reads an instruction after an opening
  phrase (#3222).

### Placement

- off_for can name a language (`legal (ja)`), and `yarn rules:measure` decides a language on its own only with enough
  documents and a clear majority; `keep_on` keeps a group on with a written reason. Japanese legal documents keep
  max-ten off; English technical writing keeps max-sentence-length on (#3224).
- Rules re-measured on current main; a rule skipped documents leave unmeasured keeps its status (#3209).

## 1.4.0 — 2026-12-13

Japanese AI-sounding text, second batch: two new rules on the shape of the text (an emoji at the head of a list item, and
the same number of 読点 in every sentence) and measured Japanese phrases in ai-tell and weasel-word. `chaff cite --url`
now reads web.archive.org pages. The Japanese language package moves to @chaffjs/lang-ja 0.57.0; @chaffjs/lang-en stays
at 0.54.0.

📦 [`chaffjs@1.4.0`](https://www.npmjs.com/package/chaffjs/v/1.4.0) ·
[`@chaffjs/lang-ja@0.57.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.57.0)

### New rules

- emoji-bullet reports list items that open with an emoji (- ✅ 準備が早い) (#3179).
- touten-uniformity reports Japanese blog prose whose every sentence carries the same number of 読点; it is on for blogs
  only, and off with a reason for statutes, manuals, academic writing, literature and speech (#3181).

### AI-sounding text in Japanese

- ai-tell counts role metaphors (右腕として, 相棒, 道しるべ), calques (時間が返ってくる, 余白が生まれる) and sales phrasing
  (パフォーマンスを発揮, スムーズにサポート) at low weight (#3183).
- weasel-word reports unsourced both-sides phrasing (という意見もあります, という声もあります) (#3184).
- Three Japanese lexicons note the stock phrases measured and kept out, since people write them as often (#3180).

### Fixes

- `chaff cite --url` fetches through node:https: web.archive.org answers 429 to Node's fetch, which always sends a
  Sec-Fetch-Mode header (#3189).

### Measurement

- The corpus fetch uses the same reader, so the weekly corpus check runs again (#3187).
- Judged-corpus issues leave out false positives on a rule the document's genre turns off, since chaff does not give
  them to a user (#3186).

## 1.3.0 — 2026-12-11

Japanese AI-sounding text: two new rules and wider Japanese coverage in five existing ones, from a survey of the
tells people report in Japanese AI-written text. Each Japanese entry is held to the place or count where people rarely
write it, so a single courtesy or a single rhetorical question is not reported. The language packages move to
@chaffjs/lang-en 0.54.0 and @chaffjs/lang-ja 0.56.0.

📦 [`chaffjs@1.3.0`](https://www.npmjs.com/package/chaffjs/v/1.3.0) ·
[`@chaffjs/lang-ja@0.56.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.56.0) ·
[`@chaffjs/lang-en@0.54.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.54.0)

### New rules

- paragraph-verdict-ending reports a document where most paragraphs close on a bare verdict (「〜が重要です」,
  "... is essential") (#3173).
- bold-heading reports headings whose whole text is set in bold (`## **Important notice**`); headings in capitals are
  left alone (#3174).

### AI-sounding text in Japanese

- assistant-residue reports a pasted reply's opener (もちろんです！) in the first paragraph, its offer to do more
  (ご希望があれば〜しましょうか？) in the last, and flattery (鋭い視点ですね); offers are not counted in an email
  (#3172).
- honesty-marker reports 率直に言うと, はっきり言えば and 明確に述べると as a lead-in (#3177).
- inline-triad reads Japanese runs of three short phrases strung on 、 (速く、安く、確実に) (#3175).
- q-fragment-answer reads Japanese (費用は？ 無料です。) (#3176).
- ai-tell counts Japanese hype words at low weight (#3169).
- closing-cliche reports a stock outlook as the last paragraph (#3170).
- excessive-hedging counts ケースバイケース and バランスが重要 (#3171).

### Fewer misses

- deadline-after-event reads an Event date line without a time of day (#3167).

### Measurement

- Planted error sets for press releases and requests for proposals (#3166).

## 1.2.0 — 2026-12-11

A new rule, version-notation-variant, reports one version written two ways. Most other changes let a consistency or
arithmetic rule catch an error it used to miss, found by the planted error sets and the seeded benchmark; a few narrow
a rule where a judged document in isamu/chaff-corpus showed a false positive. The language packages move to
@chaffjs/lang-en 0.53.2 and @chaffjs/lang-ja 0.55.2.

📦 [`chaffjs@1.2.0`](https://www.npmjs.com/package/chaffjs/v/1.2.0) ·
[`@chaffjs/lang-ja@0.55.2`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.55.2) ·
[`@chaffjs/lang-en@0.53.2`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.53.2)

### New rule

- version-notation-variant reports a version written with and without a leading v (2.4.0 and v2.4.0), or once in a
  shorter form (3.0 beside 3.0.0) (#3153).

### Fewer misses

- name-variant reports:
  - a company name with one kanji swapped for another read the same (#3151);
  - a company name whose kana head starts with a particle's letter (合同会社やまびこ工房) (#3155);
  - a place's name written once with its unit word swapped (さくら台市 and さくら台町, 地区 and 地域) (#3156);
  - a repeated name with a coined word written once with one word's ending changed (Elmbrook Water Utility and
    Utilities) (#3157).
- due-before-issue reads an incident report's follow-up deadlines against its head date (#3147).
- duration-mismatch compares a labelled length with the labelled start and end times beside it (#3148).
- announced-count-mismatch reads any noun counted right after a word pointing ahead (次の4地域) (#3158).
- date-range-reversed reads Supported:, Support: and Valid: as span labels (#3159).
- time-order points at a time written as N minutes after that is earlier than its section's first time (#3160).
- percent-sum-mismatch reads the rest written after its percentage (5% other) (#3161).
- line-amount-mismatch reads a stated count per pack, and a total of heads × a cost per head (#3162).
- date-format-consistency measures each rarer date style on its own share, so a third style is reported (#3163).
- missing-final-period counts list items closed with 。 (#3164).

### Fewer false positives

- max-kanji-continuous reads 有限公司 as a legal form closing a company name (#3149).
- use-before-definition reads a bracket that points to where a term is defined (#3150).
- doubled-punctuation does not count an ellipsis right after a comma or semicolon, an omission mark (#3152).
- bracket-width-consistency compares access dates only with each other ((参照 2023-10-27)) (#3154).

## 1.1.0 — 2026-12-10

A renamed rule's old id is now read in more places, and a team rule may keep an old id for itself. Most other changes
narrow a rule or a sentence split where a judged document in isamu/chaff-corpus showed a false positive. The language
packages move to @chaffjs/lang-en 0.53.1 and @chaffjs/lang-ja 0.55.1.

📦 [`chaffjs@1.1.0`](https://www.npmjs.com/package/chaffjs/v/1.1.0) ·
[`@chaffjs/lang-ja@0.55.1`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.55.1) ·
[`@chaffjs/lang-en@0.53.1`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.53.1)

### Renamed rule ids

- A renamed rule's old id is read as the new id, with a warning, in `eval --rule` and `feedback --rule`, in a `grade`
  rubric's rules and in a style's levels, options and limits (#3121).
- A team's `custom_rules` rule whose id is a renamed rule's old id is accepted and keeps the id, with a warning naming
  the rule the old id was renamed to (#3124).

### Sentences

- An opening bracket that never closes no longer joins the sentences after it, in an English paragraph (#3142) and in a
  Japanese one (#3144).
- The sentences of an English aside that stands between sentences are cut one by one (#3132).
- max-sentence-length measures a legend of definition lines line by line (#3133), and a colon's catalogue of single
  words word by word (#3143).
- The HTML converter drops a site-wide announcement banner (#3141).

### Fewer false positives

- undefined-acronym does not count:
  - a patent office's code before the patent number (EP 63,879) (#3117);
  - the alphabet-tail stand-in (XYZ business reason) (#3118);
  - the capitals of a reference line or a report's catalogue number (#3129);
  - codes a quoted list names ("QN" for North Quay) (#3130);
  - a compass point heading a line before a place (NE Pacific Basin:) (#3135);
  - a ship-name prefix (USS Harrow) (#3136);
  - a state code after a preposition where the document writes states after its places (landfall in TX) (#3137);
  - capitalised table values (LOW-MELT PARAFFINS, OBLONG) (#3140).
- undefined-acronym reads three more definitions in place (QPV is the Quay Port Village scheme; (or HARLOG);
  “QPV” = …) (#3134).
- clause-chain does not count 必要に応じて, and counts とともに、 after a predicate (#3119); it does not count を踏まえつつ,
  と異なり, a manner を持って, a resumed clause or すべく as a join (#3138).
- bracket-nesting: a quotation closes over the openers left open inside it (#3145).

### Corpus and CI

- chaff's accuracy page is re-measured at 1.0.0 (#3111), and the cached-corpus drift from the weekly check is
  accepted (#3139).
- PR CI takes less time than at 1.0.0:
  - each rule YAML is parsed once per process (#3125);
  - the heaviest test files are split and the test parts rebalanced (#3112, #3113, #3127);
  - the document checks, bench, planted, corpus, rule examples and guide screens run side by side or once per PR
    (#3115, #3116, #3122, #3128);
  - Windows PR tests run only on files that touch the system, and macOS runs daily (#3114, #3126);
  - the judged-corpus check runs daily (#3120), and chaff runs on its own spec on ubuntu (#3131).

## 1.0.0 — 2026-12-07

chaff 1.0.0 promises what stays the same until 2.0.0: the commands and flags, the exit status, the chaff.yaml keys, the
stet comments, the ids of stable rules and of the genres, and the field names of the machine-readable outputs. What is
promised, and what is not, is in [docs/stability.md](./stability.md). A renamed rule's old id keeps working, with a
warning naming the new one.

0.56.0 was prepared but never published; its changes are part of this release. The package is smaller: it ships only
what runs, and the AI SDKs that `chaff test` uses are no longer installed with it. Most other changes narrow a rule
where a judged document in isamu/chaff-corpus showed a false positive. The language packages move to
@chaffjs/lang-en 0.53.0 and @chaffjs/lang-ja 0.55.0.

### Stability

- docs/stability.md and docs/stability.ja.md say what is promised until 2.0.0, and a census test for each promised list
  under `test/fixtures/stability/` fails if a promised item disappears (#3106). The genre ids are promised too (#3108).
- A rule's YAML may list old ids under `renamed_from`. The old id is still read in chaff.yaml (`rules`, `options`,
  `by_path`, `allow`), stet comments, `explain`, `relax`, `strict`, `off` and `enable`, with a warning naming the new
  id; `relax` and the others write the new id (#3107).

### Package

- The npm packages ship only `dist`: no TypeScript sources and no source maps. Types come from the generated `.d.ts`
  files, which a plain TypeScript consumer can check without `skipLibCheck` (#3090).
- `openai` and `@anthropic-ai/sdk` become optional peer dependencies. A plain lint loads neither; `chaff test` loads only
  the SDK of the chosen backend and, when it is missing, says which package to add, in the document's language (#3091).
  Users of `chaff test` add their backend's SDK themselves (`npm i openai`, `npm i @anthropic-ai/sdk`).

### Findings

- total-mismatch adds up English counts listed right before a total in a sentence ("30 new features, 12 revisions and 8
  notes, for a total of 48 items") (#3092).

### Fewer false positives

- clause-chain does not count as a join:
  - によると, と比較して or も含めて (#3062);
  - a helper verb the tokenizer misses (待っておられる, 増えつつある) (#3063);
  - the から of a sentence closed by からです (#3064);
  - the て of a provision citation (読み替えて適用する) (#3065);
  - a clause that という takes after a comma, or および after a noun (#3066);
  - the て of しても好い or しても宜しい (#3068);
  - にしても after a noun and before a comma (#3093);
  - the と of と同時に (#3094), or それだのに opening a sentence (#3095).
- undefined-acronym:
  - does not count the capitals of a respelled pronunciation (pronounced ACK-kis) (#3080);
  - does not count the label before a post office box number (POB 533) (#3081);
  - reads a paragraph about an abbreviation that writes it out over small words (SME) (#3083);
  - reads a two-letter name joined by a small word as written out (Member of the Senedd, MS) (#3084).
- undefined-term reads the titles an inline bullet opens as names (#3061), and trusts, stock exchanges, Spanish
  national bodies and official manuals as names (#3067).
- defined-term-form reads a plural after a bare "other" as the rest of a kind (#3069), a gerund inside the noun phrase
  as narrowing a defined term's lower-case form (#3070), and a quoted term after naming words in a bracket as a
  definition (#3071).
- orthographic-variant:
  - compares a verb in a list of verbs apart from the noun (#3073);
  - compares かく in kana idioms apart from 書く (#3074);
  - reads 吐ぶつ (#3075), 細物 and 董事 (#3079) as one word;
  - skips an acronym's letters picked out across its expansion (#3077) or inside a word (cOAlition) (#3082);
  - reads a company's katakana name as the company's also without its form (#3085).
- total-mismatch does not read 合わせて used as a verb (力を合わせて) as a total word (#3096).
- undefined-term skips a run cut by a page number or reaching a field label (#3103).
- orthographic-variant reads 〜ことをもって as 以て, not 持つ (#3104).
- max-kanji-continuous does not count a decision word after a body's name (〜協議会決定) as part of the name (#3105).

### Documentation

- The READMEs and the site's landing page lead with what chaff catches (#3100), and the site has an accuracy page
  measured on the judged chaff-corpus (#3102).
- The Claude Code plugin's version follows the package's (#3101).

### Corpus and CI

- The lab corpus documents are stored again with the current HTML converter from their pinned URLs (#3089).
- The CI test parts are rebalanced from a fresh times table (#3060).

## 0.55.0 — 2026-12-05

This release comes from judging findings in isamu/chaff-corpus: most changes narrow a rule where a judged document
showed a false positive, and four new checks report the habits of generated prose and a common grammar slip. The
language packages move to @chaffjs/lang-en 0.52.0 and @chaffjs/lang-ja 0.54.0.

### New checks

- section-reflection-ending reports a document where most sections close on a personal reflection (#2982).
- inline-triad reports three short phrases strung on commas with no "and", again and again (#2992).
- agreement-slip reports a noun where a second verb belongs after "to" (#2998).
- unbalanced-bracket pairs the brackets of each heading on its own line (#3003).

### Fewer false positives

- undefined-acronym:
  - reports a name-heading acronym only when the document never writes its name out (#2928);
  - reads DC, which a general reader names by its letters, as an everyday word (#2933);
  - reads a particle closing a sentence after "be" as emphasis (#2988);
  - reads a noun and である before an acronym as its gloss (#2991);
  - reads a definition with the term in bold inside the quotes (#3011);
  - reads a glossary entry pointing to the acronym's name (#3012);
  - knows the SQL keywords CAST, CALL, ROLE and NULL (#3013);
  - does not count the capitals of a designation cited by number (#3044);
  - reads the acronyms a style guide lists as abbreviations as known (#3047);
  - does not count capitals named as a thing typed in code (#3048);
  - reads a name given in the heading or headword above the acronym (#3049).
- undefined-term:
  - leaves a line of insurance cover named in a list of required coverages (#2941);
  - leaves a defined verb written with an ending (#3015);
  - leaves a run whose initials follow it in brackets, unquoted (OSS) (#3043);
  - leaves company forms written with marks (Citibank, N.A.) and well-known institutions (#3045);
  - reads the capitalised words after a name and a small word as the rest of that name (#3046).
- orthographic-variant:
  - compares 支払後 with the compound heads the document writes so (#2923);
  - does not compare a dish name's 丼 with the bowl どんぶり (#2984);
  - skips a word of an obfuscated email address (#3039);
  - compares にかかわらず and におかれては apart from their verbs (#3040).
- max-kanji-continuous:
  - reads a run made of proper nouns by their part of speech (東北地方太平洋沖地震), and counts an organisation's name
    apart from the ordinary words after it (#2914);
  - breaks a run at a 別 that breaks things down (#2931);
  - splits a run closed by a term the document repeats on its own (#2934);
  - does not count a run followed by its reading in hiragana (#2997).
- max-sentence-length:
  - measures a sentence quoted from an article the writer names beside it (第13条「…。」) apart from the words around it
    (#2916);
  - does not count the label that opens a note (（注）１．, ※3:) (#2917);
  - measures a flattened table whose cells are a figure with another in brackets (201（16）) cell by cell (#2918);
  - counts each title listed after a colon as one word (#2987);
  - cuts a flattened table at a header row of unit cells (#2999).
- clause-chain does not count a particle written with a verb (に基づき, を含めて) (#3009), the て of a prohibition
  (してはならない) (#3016), or に向けて, に応じて, に沿って, をもって and a permission ending (#3041).
- concrete-evidence-density leaves a checklist of list items with no full stop (#2927) and a procedure the reader will go
  through ("you will") (#2930).
- bold-label-list does not count a glossary term given with its name in another script (#2922), and leaves a tips list
  whose items link to the page behind each piece of advice (#2936).
- defined-term-form leaves a longer word that is part of another defined term (#3008) and a term quoted as the term a
  law's article defines (#3014).
- weasel-word leaves と言われている after a clause on how a temple or shrine was founded (#2921).
- heading-echo leaves a tutorial step whose first sentence gives its heading's instruction (#2924).
- closing-cliche reads a last line that urges a try with a chatty ね (#2925).
- preamble-length leaves a page whose only body headings are its examples (#2929).
- list-item-form-mix reads a noun after an adverb (発売はまだ先) as a predicate, not a phrase (#2939).
- oxford-comma-consistency reads the item after "and then" by the word past "then" (#2985).
- number-style-consistency skips a figure glued to a name and one opening a log entry (#2986).
- latin-spacing does not count a source line with a URL and an access date (#2989).
- no-mixed-desumasu does not compare a contributor's profile section (#2990).
- repeated-sentence-ending skips a paragraph that opens with a flattened table (#2993).
- topic-predicate-distance reads 〜については as a later clause's own topic (#2995).
- obligation-without-deadline leaves a duty to pay a charge accruing on a late payment (#3000).
- ngram-repetition leaves the phrase each named entry of a specification carries (#3001), one-line status items that
  differ only by a leading name (#2910), and the outcome line recorded after each resolution (#2911).
- comparative-without-baseline reads 〜することで before a comparison as its cause (#3002).
- date-format-consistency compares a line repeated on every page apart from the body (#3010).
- expletive-construction skips a passive whose only "that" points at a noun (#3042).

### Parsing

- The Japanese adapter reads 学びや before a noun as 学び and the coordinating や (#2996).
- A run of hyphens written as text in HTML no longer becomes a setext heading (#2940).

### Corpus tooling

- Corpus-case issues track only what lint can act on, and judge cases go to one summary issue (#2932); the sync reads
  findings known by sha256 (#2943) and leaves out entries lab main already settles (#2983).

### Documentation

- A second route to the chaff skill, without the plugin (#2104).

## 0.54.0 — 2026-11-28

This release comes from judging findings in isamu/chaff-corpus: every change narrows a rule where a judged document
showed a false positive.

### Fewer false positives

- undefined-acronym leaves the letters a sentence says an identifier starts with (starts with XI) (#2887), knows NYC as
  an everyday place name (#2889) and the stand-in name AN Other (#2890), reads the acronym that heads a name spelled out
  with its own longer acronym as explained (XSL Transformations (XSLT)) (#2896), and does not count the spaced capitals
  of a name the document also writes joined (JS Conf / JSConf) (#2899).
- max-kanji-continuous reads 〜貯蓄, 〜融資, 〜講習 as scheme names (#2888), skips a quoted name that ends in a bracketed
  note (#2895), reads a line ending in a notice title word (について, お知らせ) as a title (#2897), and takes 方針 as a
  title ending (#2898).
- topic-predicate-distance closes a topic at a question's 〜のか、 (#2891), at a copula's reason (〜ですから、) before a
  new noun topic (#2892), at 〜であり、 when an act topic (〜することは) is followed by a subject of its own (#2893), and
  inside a 〜という clause before a new topic (#2894).
- unqualified-superlative reads 〜ためには in the same sentence as the superlative's purpose (#2901).
- no-doubled-joshi reads a time word's の before the run's last noun as one name (#2903).
- ngram-repetition leaves the phrase every section of a repeated form carries (#2904), the clauses of a resolution
  (RESOLVED, / WHEREAS,) (#2905), and a phrase built only on the words of the document's title (#2906).

## 0.53.0 — 2026-11-27

This release comes from judging findings in isamu/chaff-corpus: most changes narrow a rule where a judged document showed
a false positive, and a few add a pattern a judged document showed chaff missing.

### New patterns

- unknown-word reports a capitalised slip of a caption the document also writes correctly (#2867).
- numbering-gap reports a two-part number whose first part is not its section's (4.3 inside 5) (#2883).

### Fewer false positives

- topic-predicate-distance closes 〜であり、 before an act the final copula is said of, and a passive 〜され、 before a new
  topic (#2849, #2857).
- max-kanji-continuous reads 都道府県/市町村 + organisation unit as one name (#2850).
- undefined-acronym leaves a register's label before its number and the model letters of a price list (#2851).
- unqualified-superlative reads 〜内でも as a scope anywhere in the sentence, and leaves the simplest form a writer
  presents (#2852).
- ngram-repetition leaves the formulas items carry: a closing per numbered example, a quoted file name, board minutes'
  stock lines (#2853).
- unknown-word knows cmake, rustc and collab, and a word the document writes before a release number elsewhere (#2854).
- orthographic-variant does not compare a spelling shown as wrong (× Rspec / ○ RSpec) (#2855).
- obligation-without-deadline reads 〜の際に and 〜と合算して as the duty's time (#2856). request-without-deadline reads a
  request repeated at intervals as timed (#2859).
- colon-lead-in counts a duty that ends in a copula (The guide should be:) (#2860).
- adverb-overuse does not count likely, a stance adverb like probably (#2861).
- hyphen-as-dash leaves an issue title a list item copies before its number (#2863).
- space-before-punctuation leaves an ABNF grammar in a plain-text specification (#2864).
- oxford-comma-consistency reads E.g., and a clause before purpose infinitives as no list item (#2865).
- requirement-smell leaves an act + など that gives an example of how to do the act that follows (#2866).
- list-item-form-mix reads a clause followed by 等 or など by its predicate (#2869). step-statement-mix reads an item
  whose verb follows a preposition and a relative word as a noun phrase (#2879).
- unbalanced-bracket reads the brackets of an IPv6 URL as the URL's (#2870).
- date-format-consistency leaves an access date in brackets after a source (#2871).
- teki-overuse leaves the fixed triad 身体的・精神的・社会的 (#2872).
- all-caps-shouting leaves the outage markers of an incident timeline (#2874).
- kutoten-consistency reads a comma between primed reference signs (ａ′，ｂ′) as a sign separator (#2875).
- undefined-term leaves a heading run in before its clause's number, cited by its title (#2877).
- reference-topic-missing ends an English topic before a word that says what about it (regarding) (#2878).
- no-mixed-desumasu reads a chronology's last row opened by 現在～ as a row, not body text (#2880).
- defined-term-form reads the quoted name that opens a definitions entry as a definition (#2881).
- use-before-definition reads a term followed by (defined below) as pointing ahead (#2882).

## 0.52.0 — 2026-11-26

This release comes from judging findings in isamu/chaff-corpus: most changes narrow a rule where a judged document showed
a false positive, and a few add a pattern a judged document showed chaff missing.

### New patterns

- unfilled-placeholder reports a template's user name left in a web address (#2822).
- ai-tell holds "It doesn't have to be (that way)." (#2827). cliche reports "speak for themselves" / "speaks for itself"
  (#2830). padded-intro reports the clipped "Good news:" turn in an English opening (#2831).

### Fewer false positives

- preferred-term and internal-jargon declare `uses: [pos]` (#2817). unknown-word knows systemd and sudo (#2821).
- step-statement-mix and list-item-form-mix read a step that states, then orders, as an instruction (#2818, #2824);
  list-item-form-mix reads a relative clause's verb as the noun phrase's (#2832).
- bold-emphasis leaves a bold that holds only a code to look for (#2819). pseudo-heading leaves a bold statement, a
  bracketed caption and its example, and a mid-section link-list label (#2834).
- obligation-without-deadline leaves a return made under a return authorization (#2820).
- closing-cliche reads the last line before a closing note set in italics (#2823).
- contraction-consistency leaves a full form in a clause beside plain-language summaries (#2825).
- no-mixed-desumasu leaves the note after a list item's bold label (#2826). no-doubled-joshi separates a である clause
  with one の (#2836).
- oxford-comma-consistency reads a final "taxis or rideshares" as one item (#2833).
- bracket-width-consistency counts a count's bracket and a case number's kind with the prose (#2835).
- topic-predicate-distance stops at a prefixed noun topic after 〜ますが and at であるため before a request (#2837).
- max-kanji-continuous splits at a form name used alone and at a kanji-numeral 丁目 block (#2838). max-sentence-length
  measures a Japanese link title run into its blurb apart (#2842).
- ngram-repetition leaves a run of sentence endings to repeated-sentence-ending (#2839).
- use-before-definition leaves a use that points ahead (下記, 後述の, the following, below) (#2841).
- expletive-construction leaves a passive whose it names a thing (It is designed to …) (#2843).
- requirement-smell leaves an open word in a reason clause (〜となるため、) (#2844).
- currency-notation-consistency leaves a coin named by a code and one digit (#2845).

## 0.51.0 — 2026-11-25

This release takes in what markdownlint, textlint, Vale and remark-lint offer and chaff lacked: a team can now list its
terms and the words it keeps to one form, allow text with a reason, limit its own rules to parts of a document, leave
files out, and choose its register. New rules check Markdown shapes, transcripts and Japanese wording. The fixes that
follow come from judging findings in isamu/chaff-corpus and from writing the rule samples.

### chaff.yaml and stets

- `terms:` lists a team's terms; term-form reports one written in another case, width, hyphen or spacing (#2778).
  `consistent:` lists words a team keeps to one; term-consistency reports a mix in a document or across files (#2780).
  Both say why they did not run when their key lists nothing.
- `allow:` names text never to report, literal or regex, for every rule or one, and requires a reason (#2772).
- `scope:` on `custom_rules` and `prefer` entries limits where they read: headings, lists, tables, quotes and so on
  (#2774).
- `exclude:` globs leave files out, and files the repository ignores are skipped (#2775). `by_path` entries take
  `rules` and `options`, so one chaff.yaml can hold contracts and manuals (#2757).
- no-mixed-desumasu's `body` option lets a team require です・ます or である instead of the document's majority
  (#2776).
- stet ranges cover the blocks between a begin and an end comment, and a stet can name one matched word (#2773).
  stets and `allow:` share one suppression path.

### New rules

- filler-word reports fillers left in minutes made from a transcript; it is off in legal, academic, literature and
  speech documents (#2777). sa-ire reports a godan causative with an extra さ (読まさせて) (#2767).
- pseudo-heading reports a bold line standing in for a heading in a document that uses headings (#2765);
  heading-marker-no-space reports #見出し and ##Heading, which render as text (#2768).
- link-definition-unused reports a reference-link definition no link uses or one defined twice (#2766);
  reversed-link reports a link written (text)[URL] (#2769).
- table-absorbed-line reports a sentence run into a table as one more row (#2770); enumeration-marker-mix reports an
  item number written in another form than the rest of its run (#2763).

### AI-likeness

- honesty-marker reads "Let's be honest" (#2754); ai-tell weighs the one-tip pitch (If you only do one thing …) and
  意外と見落としがち (#2755); cliche reads "punches above its weight" (#2756); closing-cliche reads a business's "here
  to help" as the last line (#2753).
- weasel-word skips a clause naming an origin (造語, 語源) and the bare "Scientists believe", and keeps the quantified
  forms (#2701). comparative-without-baseline leaves 新た, an intent split across tokens, an alternative after the noun
  phrase and a baseline named in a code example before it (#2703).
- vague-word-density counts fixed wordings but does not report them (#2685). nominalization matches a compound event
  noun as written (計画運休) (#2720). adverb-overuse leaves an -ly word before a number or one opening a naming aside
  (#2692).
- teki-overuse leaves the 的 inside a term the document defines, and 基盤的経費 and 競争的研究費 join the fixed terms
  (#2719, #2735). repeated-sentence-ending does not count a flattened table row in a run (#2730).

### Rules

- topic-predicate-distance closes the topic's clause before a later subject, at 〜であり、 before a clause subject and
  before 〜ことが必要である, but not at another topic's 〜であり、 (#2684, #2728, #2731).
- max-kanji-continuous splits at 委員 after a body's name, at a 当 inside a run and before 両殿下, leaves a title in
  『』 and drops a trailing kanji-numeral quantity (#2686, #2748).
- undefined-acronym reads template blanks, names earlier in the paragraph, form labels, event titles and talk items in
  a list of past events, and reads HDMI as an everyday word (#2680, #2729, #2749). undefined-term leaves title-case
  prose and a one-word back-reference to a longer run (#2743).
- unfilled-placeholder reads a 〇〇 glued to a title (取締役〇〇), a blank inside a mail address and a ward left
  without its town (#2727, #2752).
- preamble-length does not measure a notice whose only heading is its contact box, a press release's dateline lead or
  a letter set out under 記 (#2681, #2760). empty-table-cell skips the conditions a catch-all row leaves blank (#2683).
- one-sentence-paragraph-run reads a footnotes section's notes as entries (#2687). missing-final-period does not count
  a one-line link label (〜で見る) (#2723). max-sentence-length skips an email's subject field (#2726). title-length
  does not count a newsletter's issue date in brackets (#2745).
- list-item-form-mix treats a minority ※ or 注： item as a note, leaves dated press-release titles, and reads verbs an
  object follows (Dry and lube the chain) as an instruction (#2712, #2762).
- use-before-definition reads a document's own name and a GitHub alert as not a use (#2691). defined-term-form skips a
  term written twice in a row and a lower-case term joined to an ordinary word before a shared noun (#2719, #2750).
- request-without-deadline leaves a heading that names a case, a dated timeline item and a proposal's start date
  (#2705). obligation-without-deadline leaves a duty a payment schedule, a final award or a prior approval times
  (#2738).
- no-doubled-joshi skips the entries of a reference list (#2666). no-nakaguro-parallel reads a katakana chain written
  the same way again and again as a name (#2718). quote-without-source reads 「…」と言われるほど as a received saying
  (#2721). unbalanced-bracket skips a short title line that opens [ for a date (#2711).
- article-sound reads SAR as a word and takes SOW either way (#2694, #2733). unknown-word joins a word split by an
  inline tag, accepts a lower-case name the document also writes with an inner capital, and knows comms (#2709,
  #2741). known-misspelling leaves a period spelling a document uses repeatedly (#2717). hyphen-as-dash leaves the
  hyphen of a name set in emphasis (#2761).

### Consistency

- orthographic-variant leaves a kana verb stem before a suffix (つきたて) beside a kanji noun of its sound (月), a set
  compound in kanji alone (申込締切) beside okurigana in another compound (申し込み画面), and a run-in article title
  copied without its link, and reads 方 before が and a verb of being as the person (#2662, #2678, #2696).
- oxford-comma-consistency sets aside a which/who clause after an opening phrase, coordinate modifiers, a set-off
  phrase, an and inside an item, and the introduction after a sentence-opening And or But (#2697, #2737, #2764).
- title-case-consistency counts neither "if" nor "nor" and leaves a heading that is a name with its acronym in
  brackets (#2695, #2742). which-that-consistency leaves "consent which will not be unreasonably withheld" (#2744).
- latin-spacing skips a lone letter between spaces, checks a label joined by または or 及び part by part, and leaves
  the space between a title in letters and the name after it (#2698, #2759).
- name-variant reads a form that fills a quotation by itself, "the White House" beside "Whitehouse", more word endings
  and e for s as a period spelling (Turke / Turks) (#2704, #2736).
- no-mixed-desumasu sets apart blog asides of feeling and a lone page pointer under its heading (#2702).
  contraction-consistency leaves a plain-language summary beside the clauses out of the report (#2689).
- bracket-width-consistency compares bracketed item numbers inside a line only with other labels (#2693).
  fullwidth-alnum-consistency leaves examples bracketed after a width's name and the title after a dated list item's
  date (#2710). quote-style-consistency ignores the quotes of a value after an unclosed code mark (#2700).
  number-style-consistency does not count a number that names a coin or a note (十円玉) (#2751).

### Dates

- date-weekday-mismatch gives a yearless date the year of the one date in the document with the same month, day and
  weekday, and pairs a weekday written before its date in brackets (#2734, #2740).
- date-format-consistency groups a bracketed date at a list item's end on its own and compares line-head dates within
  their section (#2715). date-without-year leaves a day the text gave earlier with its year (#2758).
- period-label-conflict reads a quarter written with another year as that year's (#2669). elapsed-years-mismatch
  reads the year a word of opening gives in the count's sentence (#2672).

### Facts

- net-amount-mismatch reads a payslip's 総支給額, 控除合計 and 差引支給額 set out in sections of their own (#2658).
  change-rate-mismatch reads an earlier value written without its noun (#2664). serial-range-reversed reads a code
  with a digit group before the hyphen (#2668). version-mismatch reads the current release stated in an earlier
  sentence (#2670).
- product-exceeds-maximum reads "in a day" and other English period forms (#2671). summary-fact-mismatch measures a
  sentence's label without its article (#2674).
- cross-doc-fact-conflict, cross-doc-term-variant and cross-doc-duplicate-definition report every side of an even
  split (#2673, #2676).

### Markdown, code and changelogs

- code-fence-language-mix skips compiler error output after an error lead-in and a block of printed output with a
  status mark and no prompt (#2707, #2746). shell-prompt-mix reads gdb, lldb and pdb sessions and digit-led unprompted
  lines as output (#2708).
- broken-link reads the section names MDN's Compat and Specifications macros give (#2747).
- empty-section skips an empty heading inside a changelog's run of version headings; bold-label-list, bold-density and
  sentence-rhythm are not measured inside a changelog's release sections (#2713, #2714, #2716).

### Messages and CI

- The excerpt above a finding in a table row stops at the row's end (#2675).
- The prose scan reads `docs/ChangeLog.md`, not the rule sample pages (#2724).

## 0.50.0 — 2026-11-22

This release completes the rule samples: every rule that runs as a lint has a page in each language it runs on. Writing
the pages showed where a rule missed natural wording, quoted the wrong span, or said its rule text badly, and those are
fixed here too.

### Samples

- `docs/samples/ja/` and `docs/samples/en/` now cover every lint rule: wording, AI-likeness, structure, consistency,
  readability, slips, team and facts rules (#2570–#2667). The four rules judged by AI under `chaff test` have no page.

### Explain and messages

- explain names the genre whose numbers it shows, says when the genre does not run the rule, reads a placeholder's
  description without quotation marks, keeps a long option choice apart from its meaning and writes （既定） in
  Japanese (#2574, #2578, #2609, #2644, #2645).
- Level lines agree with their number at 1 (#2576). ai-generated-composite names its signals, not their ids (#2579).
- Consistency rules for figures and marks, ordinal-suffix-mismatch and vague-deadline quote their sentence, not a window
  cut mid-word (#2592, #2611). one-sentence-paragraph-run and demonstrative-opener-run quote their own sentences (#2628,
  #2630).
- bracket-width-consistency reports a half-width pair once, kutoten-consistency a sentence's odd marks once,
  chat-citation-residue one mark once (#2614, #2616, #2626).
- double-negative names every double negative in a sentence, internal-jargon every listed word, and
  expletive-construction its sentence's own form (#2617, #2623, #2642).
- misconversion and nonstandard-word say that `names` in chaff.yaml keeps a form; cross-doc-term-variant's advice names
  preferred-term (#2606, #2629). repeated-sentence-head says how much of each opening it compares (#2638).

### AI-likeness

- contrast-framing counts a denial its own subject answers (#2584). まるで and the figure it opens count as one figure
  (#2582). A doubled dash set as one counts once in no-em-dash (#2583).
- ngram-repetition leaves the words touching a figure's aside (#2567). nominalization reads the compound a verbal noun
  ends (#2585). agentless-passive quotes the passive verb, and a time から is not an agent (#2586).
- A lexicon phrase's head verb matches its inflections (moved the needle) (#2591). expletive-construction counts a
  perfect or modal be (#2625). cliche reads at the end of the day and on the same page only as the figure (#2618).
- proper-noun-density points at the sentence with the most names (#2640). email-greeting-closing takes thanks for the
  reader's time as an opening (#2639).

### Rules

- numbering-gap reads Rule, Clause and Regulation headings as Sections (#2608). unfilled-placeholder reads a capitalised
  bracket a closing word ends ([Candidate Name]) (#2633).
- requirement-smell reads as quickly as possible as a loophole about time (#2594); unqualified-superlative reads the
  lightest and the cheapest (#2598); very-adjective counts an adjective the tagger read as a noun (#2599).
- agreement-slip and less-for-fewer read a plural before to, leave fewer comparing counts (a third fewer requests) and
  leave homophone pairs to homophone-slip (#2632, #2636). homophone-slip leaves "your welcome email" (#2595).
- use-before-definition checks a party's single-kanji short name (#2596); defined-name-repeated reads the second party
  after and (#2610).
- outside-announced-list reads a list after は、 (#2605); a count in an earlier clause is not what a later 以下の
  announces (#2580); words said to the writer are received, not quoted (#2581).
- list-item-form-mix reads an unclosed item opening with a subject and its verb as a sentence (#2613); a noun + 連用形
  compound at a sentence end reads as a noun (#2615); oxford-comma-consistency leaves a relative clause set off after
  a name (#2635).
- hiragana-fukushi reads 直ぐ (#2619); misconversion finds 始めて before 食べる, 見る, 使う and 乗る (#2627);
  orthographic-variant reads an English heading's words with the body's and leaves the desk 受付 apart from 受け付け
  (#2620, #2648).
- request-without-deadline reads その日のうちに and 当日中に as deadlines (#2631); obligation-without-deadline reads "by
  the" as a deadline only before a time (#2602).
- title-case-consistency, required-listed-as-preferred, vague-figure-reference, missing-final-period,
  max-sentence-length and preferred-term each leave a shape they misread (#2600, #2603, #2604, #2637, #2641, #2643).

### Facts

- arrival-before-departure reads 東京発 07:45; connection-time-short reads a row opening with its time and Arrive;
  deadline-after-event compares a yearless deadline with a single yearless event; phone-number-variant reads a number
  after at, on or us (#2650–#2653).

## 0.49.0 — 2026-11-21

This release fixes false positives found by judging the 0.48.0 findings in isamu/chaff-corpus, and adds a page per
rule showing a text chaff fixes: the original, what chaff says, the corrected text and the settings.

### Samples

- `docs/samples/ja/` and `docs/samples/en/` hold one page per rule: a realistic original, chaff's real output, the
  corrected text, why it changed, and the chaff.yaml settings. A test runs chaff on every page, and
  `yarn samples:update` regenerates the output (#2564). The first pages cover max-kanji-continuous, no-mixed-desumasu,
  closing-exhortation, undefined-acronym, empty-intensifier and dangling-reference.

### AI-likeness

- concrete-evidence-density judges a subheading repeated under three or more items with its whole item (#2549).
- vague-word-density treats the law's own security-duty wording (appropriate … safeguards) as a term of art in legal
  documents (#2560).
- expletive-construction leaves speaker turns of verbatim minutes alone (#2565).
- ngram-repetition reads 「〜は次のとおりであります。」 before each table as a fixed ending (#2562).

### Sentences

- A Japanese bracket opened full-width and closed half-width after a full stop pairs with that close (#2553).

### Rules

- undefined-acronym reads FAR, DFARS and DFAR as citation series, with `section` before the number, and an RFC
  reference entry with a long label as the cited work (#2548, #2550).
- max-kanji-continuous reads a name set on a line of its own above its number, and a run that fills the brackets right
  after a word (its gloss), as names (#2541, #2546).
- topic-predicate-distance closes a topic at the polite negative ませんが and an act topic (〜することは) at 〜ますが
  (#2545, #2547).
- no-mixed-desumasu leaves ＊ notes and a plain sentence ending in よ, ね or かな that speaks to the reader (#2559,
  #2566).
- max-sentence-length and max-ten cut a chronology dated with era names into its rows (#2552).
- name-variant leaves a dictionary word after a or an, and a spelling shown wrong after ×, ✗ (#2555, #2557).
- orthographic-variant compares 〜ばよかった and よかったら apart from 良い, and leaves a kanji suffix (山, 用) beside an
  unrelated kana word (#2556, #2558).
- no-doubled-joshi reads のような / のように as a set phrase (#2551).

## 0.48.0 — 2026-11-20

This release fixes false positives found by judging the 0.46.0 and 0.47.0 findings in isamu/chaff-corpus: contracts,
business reports, meeting notes, manuals and annual securities reports.

### AI-likeness

- concrete-evidence-density counts named things and domain names as concrete, and reads a parent section with its
  subsections (#2491).
- adverb-overuse does not count the -ly word that opens a title-case line (#2488).

### Sentences

- A run-in item heading of a one-line Japanese report starts its own sentence (#2492).
- An English sentence ends at "etc." before a sentence-start word across a line break (#2529), does not end at a.m. or
  p.m. before a word in lower case (#2480), and a bare URL hides only the address, not the sentence end after it (#2479).

### Rules

- undefined-acronym reads an expansion in the parent list item or in quotes, a definition across inline markup, NB, HR
  and MS Excel as explained (#2490, #2496, #2531).
- numbering-gap and dangling-reference read a subsection run into its section heading's line as an address (#2494).
- vague-word-density does not count a word a law or a section governs (#2495); requirement-smell does not read 等 in a
  term law fixes (消費税等) (#2497).
- Fewer false findings on real documents:
  - broken-link leaves file-type and size labels ([PDF:47KB]) (#2489).
  - taigen-dome-in-prose does not count a question closed by か (#2493).
  - max-sentence-length leaves a reference's author list and a leading parenthesised sentence (#2485).
  - name-variant leaves ordinary words, contractions, plural acronyms and file names (#2481).
  - no-doubled-joshi reads 他の, との間 and a clause subject の apart from a nesting chain (#2478).
  - topic-predicate-distance reads 最後は as an adverb (#2486).
  - unbalanced-bracket and bracket-nesting leave verse quoted with the mark reopening each line (#2483, #2484).
  - doubled-punctuation leaves a dot leader in a table (#2477); space-before-punctuation leaves a spaced ellipsis
    wrapped across a line break (#2482).

## 0.47.0 — 2026-11-20

This release catches more bold benefit labels, stacked email closings and half-width/full-width slips in headings, and
fixes false positives found by judging the 0.46.0 findings in isamu/chaff-corpus.

### AI-likeness

- bold-label-list counts labels that state a gain with the lead sentences (#2441).
- closing-cliche counts an email courtesy stacked beside another stock closing (#2449).
- adverb-overuse does not count stance adverbs (probably, apparently, honestly) (#2448).
- ai-tell skips a phrase inside a title-cased name (#2442).

### Rules

- fullwidth-alnum-consistency counts a heading's letter and number written in different widths (Q５) (#2444), and does
  not take one phone number as the document's way of writing (#2440).
- unknown-word reports a closed compound the document writes apart (flagsalute beside flag salute) (#2443).
- Fewer false findings on real documents:
  - max-kanji-continuous reads a trailing range word (以外, 以上) like 等 (#2439).
  - ngram-repetition leaves a form guide's per-field closing (〜を記載してください。) (#2445).
  - date-outside-period leaves the dates of a report's follow-up section (今後の対応) (#2446).

## 0.46.0 — 2026-11-18

This release catches more AI-written closings, bold labels and stock wording, and fixes false positives found by
judging the 0.45.0 findings in isamu/chaff-corpus, many of them in tables flattened into prose, forms, press releases
and interviews.

### AI-likeness

- bold-label-list does not take paragraph-length tips for captions, and counts paragraphs opened by a whole bold
  instruction (#2425).
- closing-cliche reads a closing pledge that promises effort without saying what (#2389), and a proposal's closing
  offer to discuss any questions (#2423).
- bold-density reads a field label opening a line as a name, not emphasis (#2424).
- paragraph-restatement leaves a summary that leads into a next step (#2410).
- one-sentence-paragraph-run reads paragraphs keyed by a bold term as a list of entries (#2369).
- colloquial-opener is quiet in a document written in a casual voice throughout (#2386).
- very-adjective allows up to three per 1000 words by default (#2378).

### Rules

- total-mismatch reads more total words in Japanese sentences, and English counts of people, items and documents
  (#2421).
- stray-space reads a space inside a kanji compound in running text (#2422).
- unbalanced-bracket pairs half-width ｢｣ (#2428).
- Fewer false findings on real documents:
  - Tables flattened into prose: teki-overuse (#2409), max-ten (#2429), repeated-sentence-head (#2435),
    no-nakaguro-parallel (#2375).
  - repeated-sentence-head ends a run at a heading, and reads one-sentence entries in one frame as a list (#2379).
  - taigen-dome-in-prose skips table notes and list lead-ins (#2366).
  - numeral-sentence-start does not read a worked sum as a sentence (#2368).
  - katakana-density reads the front matter's title as the document's subject (#2370).
  - comparative-without-baseline reads a place in a stack of layers and a figure with something taken out (#2371).
  - number-style-consistency reads a list sharing one unit, and leaves native counts (二通り) out (#2372).
  - orthographic-variant keeps a bracketed title's hyphens and reads イヤ as a sense of its own (#2373).
  - clause-chain does not count a list of names or a repeated step (#2374).
  - oxford-comma-consistency does not count the "and" inside a byline's title of office (#2376).
  - title-case-consistency skips a leading letter label (b. / iv) / (c)) (#2377).
  - list-item-form-mix reads noun phrases with a relative clause, an infinitive or a participle as phrases (#2381).
  - email-subject-length does not count a reference number in brackets at the end (#2383), and reads a quoted title
    under SUBJECT: (#2432).
  - yori-as-from is off for press releases, where より開始いたします is the fixed wording (#2385).
  - no-mixed-desumasu does not point at an interview's spoken answers (#2387).
  - title-length and no-mixed-desumasu leave a video's title and caption (#2417).
  - date-order reads a deadline column after the first as a list of actions, not a schedule (#2390).
  - date-without-year reads a yearly schedule in one paragraph as any year's (#2391).
  - duration-mismatch does not pair two start dates (#2430).
  - broken-link skips a regex character class and mdBook rule-identifier labels (#2392).
  - figure-reference-order allows a figure floated a heading ahead within a page (#2393).
  - space-before-punctuation skips an empty capitalised field in a reference list (#2394).
  - hyphen-as-dash skips a hyphen that joins a capitalised word onto a name (#2395).
  - all-caps-shouting skips a label a sentence names as on a screen (#2396).
  - bare-url-mix skips a URL template with placeholders (#2397).
  - code-fence-language-mix skips a block a lead-in calls output (#2398).
  - unqualified-superlative skips a superlative inside a condition (#2399).
  - defined-term-form skips another instrument's term and a term picked out of its kind (#2400).
  - dangling-participle skips an -ing phrase that is the subject of a verb (#2401).
  - name-variant skips a word whose capitals spell out an acronym (#2402).
  - outside-announced-list does not read ordinals as names (#2403).
  - party-role-name skips a plural picked out with "of the" (#2404).
  - undefined-term skips a capitalised run holding a run-together word (#2405).
  - no-lead does not read a marker line under the title as the lead (#2406).
  - request-without-deadline does not read the writer asking how to do something as a task (#2407).
  - ngram-repetition reads a phrase a heading writes as one compound as the subject (#2411).
  - requirement-smell reads a list a heading names as the page's subject (#2412).
  - warning-without-action reads 〜べきです as an action (#2413).
  - vague-word-density skips a table of contents and reads "reasonable accommodation" as a term of art (#2414).
  - preamble-length does not measure a document whose only headings are front or back matter (#2415).
  - missing-final-period skips a table cell laid out as a term line and its note (#2416).
  - empty-intensifier reads 〜には、 as naming what a necessity is for (#2418).
  - repeated-conjunction reads a run of paragraphs across a table's caption (#2419).
  - person-consistency leaves a self-reference set against another person (僕は…、君は…) (#2420).
  - summary-fact-mismatch reads no values inside code blocks (#2431).
  - doubled-punctuation leaves the separator after a title ending with 。 in a reference (#2433).

## 0.45.0 — 2026-11-11

This release catches more AI-written bold labels, email courtesies and restated headings, and fixes false positives
found by judging the 0.44.0 findings in isamu/chaff-corpus, many of them in court opinions, forms and literature.

### AI-likeness

- bold-label-list counts a run of paragraphs that each open with a bold statement (#2341).
- heading-echo reads a Japanese cleft first sentence (〜のは、〜ことだ) by its focus (#2342).
- email-stock-courtesy counts an offer of help and "for your convenience" (#2355).
- paragraph-length-variance measures documents of nine paragraphs or more (#2344).
- rule-of-three does not count a list whose every item is a paragraph (#2350).
- emoji-density does not count an arrow between two words (#2356).

### Rules

- attachment-not-attached checks only a message as sent (one with a From, Date or Sent header); on a draft it is
  listed as not run, with the reason (#2353).
- lookalike-character reports a dash typed for the long-vowel mark between katakana (ニュ－ス) (#2359).
- Fewer false findings on real documents:
  - article-sound reads NAS as said as a word (#2340).
  - teki-overuse is off for literature/essay (#2343).
  - max-kanji-continuous reads a category named before として認定 and a one-line notice title as names (#2345).
  - demonstrative-opener-run counts a chain of "It" once and skips more expletive openers (#2348).
  - agreement-slip reads an -ics field noun (a conversational ethics) as either number (#2351).
  - date-without-year reads a year written after a slash (Jan 23/58) (#2352).
  - sentence-spacing-consistency skips pauses inside verse and the gap before a field label (#2361).
  - adversative-ga-repeat skips a dialect topic, a taken-back word and 御承知かも知れませんが (#2347).
  - dangling-reference reads a part of a unit cited to another document as that document's (#2349).
  - unfilled-placeholder skips a form's field label, a fill line's caption and a blank inside a quoted example (#2354).
  - bracket-width-consistency compares a cited note number (注(24)) apart from the prose (#2357).
  - fullwidth-alnum-consistency counts a letter and a number in different widths (Q５) apart (#2358).
  - use-before-definition skips a copied statute's definition, counts an introduction like a summary, and skips a
    term after a longer name ending in it (#2360).
  - repeated-sentence-ending starts a new run at a labelled list item (#2362).
  - empty-section reads a same-depth heading numbered under a section (3. then 3.1) as its subsection (#2363).
  - abstract-length asks no abstract of a paper whose sections are only an opening and a closing (#2364).

## 0.44.0 — 2026-11-10

This release catches more AI-written list and phrase shapes and fixes false positives found by judging the 0.43.0
findings in isamu/chaff-corpus, many of them in model contracts and research papers.

### AI-likeness

- bold-label-list reports three list items that each open with a bold lead sentence (#2321).
- ai-tell reports a single 橋渡し in a Japanese blog post (#2312).
- padded-intro: a lexicon entry can count only where it opens the sentence (`opens: true`); 近年 and 昨今 are set so
  (#2318).
- rule-of-three does not count a list of short label：figure items (#2317).
- bold-density does not count a bold run that is only a quotation or a code span (#2315).
- cliche and honesty-marker skip a phrase whose every use is in the title of a reference-list link (#2316).
- expletive-construction does not count an "It is" opening whose only "that" follows ", but" (#2319).

### Rules

- Contracts:
  - obligation-without-deadline reads a time set in a paragraph the duty's article points at (前項, 本条第N項), and
    を目途に (#2327).
  - reference-title-mismatch reads a longer form of the document's own name and 同第N条 as pointing into another
    document (#2330).
  - defined-term-form reads the definition marker (以下本契約において同じ) as no added word (#2332).
  - requirement-smell does not read 等 right after a defined term as an open list (#2334).
  - request-without-deadline reads the decision date in a proposal's schedule section (#2311).
- Fewer false findings on real documents:
  - no-doubled-joshi reads a chain through a place word (ラックの下の段) as one place name (#2325).
  - orthographic-variant reads a kanji verb after a て-form as the full verb where the document keeps helpers in kana
    (#2326).
  - number-style-consistency does not count a numeral that opens a longer word (二枚貝) (#2310).
  - katakana-density does not count the katakana words of the document's title (#2314).
  - all-caps-shouting skips a capital run that is a whole quotation (#2313).
  - duration-mismatch reads "N days and N nights" as round the clock (#2322).
  - reference-topic-missing reads a Latin link word only as a whole word (#2323).
  - absolute-exception leaves an absolute word right after a negation (#2324).
  - percent-sum-mismatch skips two percentages joined into a range or a change (#2328).
  - unbalanced-bracket reads the mouth of an emoticon as no bracket (#2329).
  - unqualified-superlative reads "the best-scoring one" as picking from a named set (#2331).
  - max-paragraph-length skips a block whose line breaks were lost (#2336).
  - redundant-expression skips a pair running into a hyphenated compound ("true fact-check") (#2337).
- Fewer misses:
  - agreement-slip catches a plural determiner after a preposition ("on these flagged post") (#2333).
  - hyphen-as-dash finds a spaced hyphen beside a code span (#2335).

## 0.43.0 — 2026-11-08

This release reads two more shapes of AI-written structure and fixes false positives found by judging the 0.42.0
findings in isamu/chaff-corpus.

### AI-likeness

- ai-structure reads bold Pros / Cons (メリット / デメリット) labels as a pros / cons pair (#2295) and numbered Option
  headings as a stock heading form (#2296).
- excessive-hedging does not stack a reported view (と思われている) or a modal inside a content clause on an earlier
  hedge (#2294).
- weasel-word leaves a phrase that names its source: an in-text citation, a reference entry, からは「…」 (#2298).
- ngram-repetition does not count a role named before a modal ("the Manager should") (#2301).

### Rules

- Fewer false findings on real documents:
  - doubled-word skips a doubled noun in a table a converter ran together (#2274), reads a noun said twice and quoted
    with と as a chant (#2275), and accepts 時点時点 and 是非是非 (#2276).
  - adverb-overuse does not count a capitalised -ly name in mid-sentence (July) (#2277).
  - undefined-acronym reads two capitalised words of five letters or more as words (#2278) and CM (テレビCM) as an
    everyday word (#2279).
  - repeated-sentence-ending counts a refrain of the same closing phrase once (#2280) and skips questions run together
    inside one sentence (#2283).
  - no-mixed-desumasu points at neither register when a document has as many of each (#2281), sets apart a page's note
    after the text it carries (#2306), and leaves a speech's 〜を…ていく declaration alone (#2307).
  - bracket-width-consistency compares a Latin line tag and an item's address with the line labels (#2282) and leaves
    out a self-citation of the document's own heading (#2286).
  - number-style-consistency leaves out a section number after § and a count of nights (#2284), and the numbers of law
    articles a document quotes (#2304).
  - orthographic-variant compares a noun joined to another (物やサービス) apart from the dependent noun (#2285), and
    決意をもって and 覚悟をもって as the attitude idiom (#2303).
  - lookalike-character does not report an example shown next to words naming such characters (#2288).
  - no-doubled-joshi reads a long name given a short one (以下「…」という) and a name quoted once and written again
    bare as one noun (#2289, #2291).
  - unknown-word accepts an -nce spelling of an -nse word (recompence) (#2290).
  - unused-definition counts spaced uses, reads quoted glosses as glosses, and is off for glossaries (#2293).
  - bracket-nesting allows three levels in literature (#2297).
  - title-length reads a Japanese heading ending in か as a question (#2299).
  - number-without-unit leaves a count whose row is bare in another column too (#2302).
  - fact-conflict leaves reference-entry fields, era years and two rows of one name (#2305).

## 0.42.0 — 2026-11-04

This release catches more of the stock phrasing in AI-written emails, proposals and advice, and fixes false positives
found by judging the 0.41.0 findings in isamu/chaff-corpus.

### AI-likeness

- closing-cliche runs on emails and proposals and reads their stock last lines ("Thank you for your prompt attention to
  this matter", "We would welcome any feedback"); its entries can apply per genre, and the ordinary lines of Japanese
  work mail stay limited to blog posts (#2264).
- cliche reads the quips of AI-written advice: "the one you'll actually use", "could have been an email" (#2262).
- padded-intro reports "The good news is" and a "Sound familiar?" hook in an English opening (#2259, #2260).
- rule-of-three measures a document with two lists of three (#2263).
- ai-structure counts a textbook outline that is the whole outline as one more measure (#2261).
- ai-tell reports a single 刺さる or 地味だけど in a Japanese blog post (#2268).
- colon-lead-in does not count a lead-in whose own verb states a duty (should, must; なければならない) (#2271).

### Rules

- Fewer false findings on real documents:
  - max-kanji-continuous skips bibliographic entries in notes (#2248), drops provision numbers after a statute name
    (#2251), splits a run at a 等 in its middle (#2267), and reads funds, designated zones and memorial ceremonies as
    names (#2269).
  - ngram-repetition does not count a phrase spread thin across a long document (#2252), a heading's phrase used as
    the subject (#2254), the step wording after a bracketed screen label (#2255), or a clause modifying a nakaguro noun
    pair (#2256).
  - undefined-acronym leaves out capitals written only as a kind of file (#2249) and capitals known only as an
    interjection (HEY) (#2250).
  - contraction-consistency does not point into a quotation (#2253).
  - topic-predicate-distance stops a cleft topic inside a という noun phrase (#2266).

## 0.41.0 — 2026-10-29

This release makes the AI-likeness checks more exact on long and structured human documents, and fixes false
positives found by judging the 0.40.0 findings in isamu/chaff-corpus.

### AI-likeness

- ai-tell scores the densest stretch of consecutive sentences instead of the whole document, so a long human text no
  longer adds up a score by its length (#2241); わかりやすく解説 counts only in a title or heading (#2213).
- ai-generated-composite no longer counts one shape twice: ai-structure counts only while it reaches its limit without
  the measures whose own rule also fired (#2234).
- ai-structure leaves questions under an FAQ heading out of its stock-heading measure (#2242).
- honesty-marker quotes the marker itself, without the comma or question mark around it (#2221).
- contrast-framing needs more than one frame per 1000 words or characters beside its share (#2237).
- colon-lead-in reads field labels that differ in one word as one template (#2214).

### Rules

- Fewer false findings on real documents:
  - English: contraction-consistency leaves out publisher disclaimers and sentences about contractions, and does not
    point at warnings (#2212); undefined-acronym reads letter-series numbers, a time zone after a clock time, a phone
    label, social handles, names in 『』, reference-entry labels, citation-series names and full-width expansions
    (#2218, #2235); unknown-word (#2219); oxford-comma-consistency (#2236); ngram-repetition (#2238);
    unqualified-superlative (#2243).
  - Japanese: no-mixed-desumasu reads お願いします as a set phrase (#2215); fullwidth-alnum-consistency (#2244) and
    no-doubled-joshi (#2245) read tables whose cells the text runs together.

### Speed

- doubled-word, known-correction and which-that-consistency no longer repeat work per pair or per word in a very long
  sentence (#2239).

## 0.40.0 — 2026-10-29

This release continues the AI-likeness work: a new rule for honesty markers, ai-tell reads headings and reports one
heavier phrase in a blog post, and bold-label-list counts bold lead sentences. The rest comes from judging real
documents in isamu/chaff-corpus, rule by rule.

### New rules

- honesty-marker reports one honesty marker (「正直、」, "Honestly,") in a blog post or business document; the
  composite reads it as a signal (#2197).

### AI-likeness

- ai-tell reports one heavier phrase in a blog post (#2190) and reads headings and titles (#2193).
- bold-label-list counts list items that open with a bold lead sentence, not only a bold label and colon (#2196).
- contrast-framing counts a written-out denial (is not, does not) as the contracted one (#2187).
- closing-cliche reads "try it" send-offs in the last paragraph (#2174); empty-conclusion sends a closing that only
  repeats the body's code to `chaff test` (#2188).
- unfilled-placeholder reads blanks in table cells, field values, addresses and phone numbers (#2191), and reports one
  blank once (#2201).

### Rules

- Fewer false findings on real documents:
  - Structure: duplicate-definition leaves out a definition in a clause the signer chooses (#2202); numbering-gap
    leaves a skip where the text writes the number, quotes an excerpt or repeats a name (#2203); undefined-term reads
    inherited definitions and capitalised words not written as terms, and reports a slip in a document's name (#2207).
  - Japanese wording: topic-predicate-distance (#2205), no-doubled-joshi (#2206), orthographic-variant (#2208),
    teki-overuse (#2209), nominalization (#2210), no-mixed-desumasu (#2194), request-without-deadline (#2175),
    requirement-smell (#2173).
  - Lists, paragraphs and sentences: colon-lead-in (#2178, #2189), max-paragraph-length (#2177), one-sentence-paragraph-run
    (#2184), missing-final-period (#2180), max-sentence-length (#2181).
  - English wording and references: contraction-consistency (#2164), spelling-consistency (#2179), latin-spacing
    (#2185), undefined-acronym (#2195), unknown-word (#2192), quote-without-source (#2182), date-format-consistency
    (#2176).

## 0.39.0 — 2026-10-28

This release deepens the AI-likeness checks. Four new rules report shapes common in generated text, the composite
reads more signals and needs only two in a blog post, and `fix-plan --all-ai-signs` with `chaff test --checks ai-tells`
makes "remove every AI tell" a loop a machine can check. The rest again comes from judging real documents in
isamu/chaff-corpus: US court opinions, the Code of Federal Regulations, Federal Register pages, Japanese statutes and
securities reports, interviews, blogs and emails. False positives found there are fixed rule by rule.

### New rules

- email-stock-courtesy reports stacked stock courtesies in an English email ("I hope this email finds you well")
  (#1932).
- closing-exhortation reports a closing that cheers the reader on (「ぜひ〜してみてください」, "You've got this")
  (#1943).
- cold-open reports an opening that piles a bare wish, a quoted echo of the previous sentence and a teaser (#2099).
- unprompted-denial reports sentences that deny a premise nobody stated (「〜の話ではありません」, "This isn't about
  tooling.") (#2103).

### AI-likeness

- ai-generated-composite reads five more AI-tells signals (over-general-claim, q-fragment-answer, closing-exhortation,
  unfilled-placeholder, bold-emphasis) (#2100), and reports two signals together in a blog post (#2143).
- ai-tell gains era words, honesty markers and Japanese closings and metaphors that human documents lack (#1939);
  announcing-opener counts guide openers and honesty markers (#1936); contrast-framing reads wider frames and counts a
  share of sentences (#1941); ai-structure counts the textbook proposal outline in business documents (#1942);
  rule-of-three runs in business documents (#1944); colon-lead-in checks English too, at its own higher limit (#2096);
  closing-cliche catches send-offs in the last paragraph (#2129).
- padded-intro knows generic-problem openers, and `chaff test` gains the `generic-opening` question (#2102).
- Fewer false findings: ai-tell holds honesty inside a Japanese sentence and drops the phrases human blog and business
  documents use as much (#2135, #2139); contrast-framing drops three false-positive shapes and re-places its floor by
  measurement (#2128); colon-lead-in counts lead-ins section after section, not bold noun labels (#2130); rule-of-three
  (#2154), bold-emphasis (#2111), over-general-claim (#2112), unqualified-superlative, with its minimum placed by
  measurement (#2116, #2132), section-length-uniformity (#2157), no-em-dash (#2153), preamble-length (#2160).

### fix-plan and chaff test

- `fix-plan --all-ai-signs` runs every AI-likeness rule, also those the genre turns off, and adds the `ai-score` level
  and when to stop; `--before <original>` lists every rule the rewrite raised; `chaff test --checks ai-tells` asks the
  bundled questions about the tells only a reader can judge (#2101).

### Rules

- Fewer false findings on real documents:
  - Japanese wording: max-kanji-continuous (#2105, #2146), no-mixed-desumasu (#2118, #2159), orthographic-variant
    (#2121), kutoten-consistency (#2125), comparative-without-baseline (#2133), topic-predicate-distance (#2134, #2144),
    no-doubled-joshi (#2165), fullwidth-alnum-consistency (#2162), ngram-repetition (#2136, #2155).
  - Lists, headings and sections: list-item-form-mix (#2126), duplicate-heading (#2122), heading-level-skip (#2124),
    heading-numbering-mix (#2150), max-sentence-length (#2119).
  - References and names: dangling-reference reads other works' units in opinions, reference lists and excerpts
    (#2115); name-variant (#2151); proper-noun-density (#2145); concrete-evidence-density (#2148).
  - English wording: undefined-acronym, with its limit re-measured (#2109, #2156, #2161), unknown-word (#2110, #2158),
    all-caps-shouting (#2106), oxford-comma-consistency (#2147), hyphen-as-dash (#2163), email-greeting-closing
    (#2107); lang-en reads AI, the US and other names as names, not verbs (#2140).

### HTML and tools

- HTML pages: a help box shown on hover (federalregister.gov Document Headings) is dropped (#2114).
- The corpus check finishes within its timeout (#2138).

## 0.38.0 — 2026-10-22

Most of this release again comes from judging real documents in isamu/chaff-corpus: US statutes and court opinions,
Federal Register notices, RFCs, Diet records, newsletters, poems and plays, and HTML pages. False positives found there
are fixed rule by rule. Two bundled profiles read Japanese verse and plays, the AI-likeness checks gain two signals, and
rules are placed by judged precision without being hidden by their own offs. There are no new rules.

### AI-likeness

- sentence-rhythm joins the ai-tells group, with a level measured for Japanese blogs (#1931).
- unfilled-placeholder reports a 〇〇 left where a Japanese business letter needs a name, a sum or a date (〇〇様,
  株式会社〇〇, 〇万円) (#1928).

### Profiles and sentences

- New profiles: `verse` ends a Japanese poem's sentences at its line ends (#1722), and `play` splits a stage direction
  in （） from the spoken line (#1726). `literature/poetry` and `literature/play` choose them.
- Japanese sentences end after a quotation closed at the line end (#1551), around a line that stands as one unit (a
  URL, a contact field, a bracketed label) (#1686), and before a ※ note line (#1724).
- English sentences: an initial before a sentence-start or lower-case word, initials after by or and, U.S. and name
  abbreviations (Jas., Wm.) before a name (#1637, #1744, #1753, #1892).

### Rules

- Catches more: agreement-slip reports two determiners in a row (the some roads) (#1654); bracket-width-consistency
  compares square brackets too (#1902).
- Placement: rules are placed by judged precision, and `yarn rules:precision` measures without the offs it wrote
  (`CHAFF_IGNORE_MEASURED_OFFS=1`); a rule file's `precision_hold` keeps a group on while a narrowing fix is due
  (#1747). one-sentence-paragraph-run is off for speech/transcript (#1678) and demonstrative-opener-run for literature
  (#1707).
- Fewer false findings on real documents:
  - Japanese wording: orthographic-variant (#1561, #1640, #1680, #1704, #1745, #1893, #1924), max-kanji-continuous
    (#1539, #1638, #1706, #1888), no-mixed-desumasu (#1543, #1673, #1755), adversative-ga-repeat (#1565, #1694),
    humble-for-others (#1566), empty-intensifier (#1548), doubled-word (#1556, #1742), no-doubled-joshi (#1643),
    teki-overuse (#1657), colloquial-opener (#1647), comparative-without-baseline (#1649, #1692, #1912),
    topic-predicate-distance (#1716, #1736), demonstrative-opener-run (#1718, #1737), tari-unpaired (#1725, #1915),
    stray-space (#1689), kutoten-consistency (#1690), bracket-nesting (#1676, #1898), fullwidth-alnum-consistency (#1562,
    #1571), max-ten (#1749), taigen-dome-in-prose (#1682), ngram-repetition (#1564), change-rate-mismatch (#1693),
    doubled-punctuation (#1895), unqualified-superlative (#1721), email-greeting-closing reads a newsletter issue (#1685,
    #1899).
  - Lists, headings and tables: one-sentence-paragraph-run (#1547, #1751), list-item-form-mix (#1552, #1727, #1752),
    missing-final-period (#1695, #1914), heading-end-punctuation-mix (#1650), heading-numbering-mix (#1913),
    colon-lead-in (#1900), title-case-consistency (#1728), title-length (#1631), empty-table-cell (#1733), no-em-dash
    (#1732).
  - Definitions, references and numbering: defined-term-form (#1553), requirement-smell (#1555, #1923),
    use-before-definition (#1642, #1746), unused-definition (#1648, #1710, #1731), duplicate-definition (#1911),
    undefined-term (#1920), defined-name-repeated (#1925), announced-count-mismatch (#1926), dangling-reference reads US
    code and Public Law citations (#1655, #1671, #1674, #1691, #1708, #1908), numbering-gap (#1645, #1677, #1729, #1921),
    citation-reference-mismatch (#1659, #1906), figure-reference-order (#1660, #1907), broken-link (#1662),
    link-text-url-mismatch (#1559), request-without-deadline (#1666), return-type-mismatch (#1894).
  - English wording: undefined-acronym (#1550, #1634, #1683, #1897, #1917, #1922), acronym-expansion-conflict (#1675),
    oxford-comma-consistency (#1560, #1719, #1741), which-that-consistency (#1653), unknown-word (#1696, #1701, #1909),
    name-variant (#1665, #1702), agreement-slip (#1700), article-sound (#1705, #1896), numeral-sentence-start (#1699),
    sentence-initial-conjunction-run (#1651), wordy-phrase (#1646), weasel-word (#1549), hyphen-as-dash (#1652, #1712),
    unrendered-emphasis (#1681), max-sentence-length (#1639, #1684, #1901), max-paragraph-length (#1635),
    number-style-consistency (#1919).
  - Dates: date-without-year (#1554, #1687, #1698, #1910), date-weekday-mismatch (#1698), relative-date-mismatch
    (#1644).

### HTML, compare and fix-plan

- HTML pages: spaces around tags, formulas, empty-looking numbered sections, table header rows and captions, footnote
  marks, section links, accordion titles and script-filled boxes are read as the page shows them (#1658, #1663, #1667,
  #1670, #1711, #1713, #1714, #1743).
- compare: a name the rewrite respelled is reported as respelled, not dropped and added (#1568), and a quotation opened
  with the closing mark is a quotation (#1570).
- fix-plan: nominalization's rewrite attaches する to the noun (#1632), and list-item-form-mix's keeps an item's force
  (#1633).
- Corpus: 青空文庫 texts are stored without transcriber notes (#1572), and Diet records drop divider lines (#1679).

## 0.37.0 — 2026-10-19

This release comes from judging more real documents in isamu/chaff-corpus: Cabinet Office press conferences, FSA
consultation FAQs, 文化庁 notices, a company handbook, CISA releases, a Senate hearing, Prime Minister's speeches, Fed
speeches and US and Japanese Supreme Court opinions. False positives found there are fixed rule by rule. Japanese
sentence splitting now ends a sentence at a lone label line. There are no new rules.

### Rules

- Sentences: a Japanese line that is only a label (第１), a line that opens with a tag such as （別添）, and a ※ line
  followed by another ※ line each end their sentence (#1526).
- Genre defaults: concrete-evidence-density is off for business/meeting-notes (#1522), and preamble-length is off for
  business/email (#1528).
- Fewer false findings on real documents:
  - Notices and letters: email-greeting-closing reads an official notice (通達), a signed-off letter and a welcome
    line (#1464, #1508); max-kanji-continuous reads a notice's addressee list as names (#1514); adversative-ga-repeat
    skips a prefatory が (#1512).
  - Brackets, numbers and ranges: bracket-nesting and bracket-width-consistency read a doubled parenthesis ((題)) as one
    (#1510, #1513); numbering-gap reads a number set off by an ideographic space as a label (#1515);
    range-notation-consistency reads a document number (直資4－5ほか) (#1516); kutoten-consistency reads a period that
    refers to an item number (#1533); no-doubled-joshi skips the の of a branch number (第70条の２) (#1451).
  - Definitions and contracts: duplicate-definition, use-before-definition, unused-definition, undefined-term,
    requirement-smell and obligation-without-deadline read attached schedules and forms, captioned labels, gerund
    phrases, "but not limited to" and "30 days notice" (#1517, #1520, #1521, #1524, #1527, #1530).
  - Japanese wording: orthographic-variant tells the person 方, a （答） label and the judging みる apart (#1525);
    max-ten reads commas between quoted or prefixed list items (#1506); topic-predicate-distance stops where the topic
    gets its own predicate (#1538); unqualified-superlative reads a named comparison set (Ｇ７の中で最も) and 最大化
    (#1546); fullwidth-alnum-consistency does not report a half-width English word (#1529); duplicate-heading reads a
    set of labels repeated for each case (#1536); ngram-repetition reads numbered item titles as a template (#1535).
  - English wording: undefined-acronym (#1448, #1509), unknown-word (#1505, #1542), contraction-consistency skips a
    short quoted phrase (#1507), oxford-comma-consistency reads an example phrase and a comma closed by a spaced dash
    (#1445, #1532), latin-spacing (#1447), bare-url-mix (#1431), date-without-year reads "6 April in one year to 5 April
    in the next" (#1511), name-variant does not offer a repeated typo as the usual form (#1519), all-caps-shouting reads
    capital headings and rosters (#1537), max-sentence-length counts only the writer's words in a citation footnote
    (#1544), title-length skips a series label and a quoted title being amended (#1518).
- Site chrome stripping keeps search results and headed header prose (#1446).

## 0.36.0 — 2026-10-18

Most of this release is what judging more real documents in isamu/chaff-corpus taught: Japanese company rules, contracts,
municipal pages, securities reports and tax notices; English OSS governance, memos, postmortems, standards and FOMC
minutes. False positives found there are fixed rule by rule, a few misses are now caught, list lines in plain text are
read one item per sentence in both languages, and there is one new rule.

### Rules

- New: kanji-compound-slip reports a long kanji compound written once with one kanji changed, where the document writes
  the usual form several times (就職永河期世代 among 就職氷河期世代) (#1402).
- number-without-unit catches a figure whose scale word drops the unit the rest of the document uses (83,494百万 among
  百万円) (#1394); announced-count-mismatch reads a one-line heading such as 3行要約 (#1408); unfilled-placeholder
  reports a template's OPTIONAL: instruction left in a report (#1412); numbering-gap names a number written twice
  before a skip once (#1393); doubled-word catches a particle repeated across a parenthetical aside (#1387);
  known-misspelling and misconversion learn typos found in real documents (#1378, #1379, #1414).
- Sentences and paragraphs: one list item per line is its own sentence and paragraph in Japanese and English, with
  appendix markers (A.1.) (#1274, #1360, #1370); modal-conflict compares list items under their lead-in's condition and
  reads a negation inside the act (#1366, #1374).
- Fewer false findings on real documents:
  - orthographic-variant: noun and verb forms of one word, split 交ぜ書き words, 係る and かかる, をもとに, company
    names, bracketed compound heads, nouns the tokenizer cut in two (#1263, #1285, #1291, #1392, #1398, #1399, #1401,
    #1404, #1417); the #1200 regression in 0.35.0 (申し出期限) is fixed (#1285).
  - undefined-acronym: company names, chemical formulas, link titles, placeholders, plural and later-heading expansions,
    code keywords, cited venues, cloud and browser names (#1260, #1275, #1383, #1396, #1405).
  - requirement-smell, nado-closed-list, obligation-without-deadline, vague-deadline, vague-word-density: lists that give
    examples, conditions, permissions and prohibitions, deadlines named in the article, 事前に, 遅延なく, words pinned down
    by a bracket (#1279, #1283, #1287, #1288, #1359, #1381, #1389, #1397, #1429).
  - Contracts: defined-term-form, numeral-sentence-start, unknown-word, dangling-figure-reference, duplicate-definition,
    dangling-reference, use-before-definition (#1262, #1280, #1281, #1284, #1304, #1286, #1289, #1361, #1380, #1385).
  - Memos and letters: all-caps-shouting, email-greeting-closing, email-subject-length read letterheads, memo labels
    (also inside HTML), resolutions and subjects on the next line (#1362, #1363, #1365, #1403, #1424).
  - Japanese pages and reports: kutoten-consistency, doubled-punctuation, max-kanji-continuous, bracket-width-consistency,
    bracket-nesting, latin-spacing, no-nakaguro-parallel, no-doubled-joshi, no-mixed-desumasu, taigen-dome-in-prose,
    teki-overuse, ime-residue, person-consistency, number-style-consistency, heading-echo, heading-numbering-mix,
    preamble-length, request-without-deadline, list-item-form-mix (#1257, #1258, #1265, #1268, #1270, #1271, #1272,
    #1273, #1276, #1278, #1292, #1297, #1298, #1299, #1302, #1364, #1372, #1373, #1376, #1409, #1415, #1419, #1420, #1425).
  - Dates and numbers: date-without-year, date-format-consistency, date-weekday-mismatch, duration-mismatch,
    total-mismatch, ellipsis-consistency, footnote-mismatch, numbering-gap (#1261, #1269, #1277, #1290, #1295, #1367, #1371, #1410,
    #1368, #1411, #1413, #1426).
  - English style: list-item-form-mix, oxford-comma-consistency, ngram-repetition, wordy-phrase,
    comparative-without-baseline, article-sound, demonstrative-opener-run, translationese-density, bare-url-mix,
    table-header-variant, broken-link, code-fence-language-mix, cliche, empty-table-cell (#1259, #1293, #1294, #1300,
    #1301, #1303, #1305, #1375, #1382, #1384, #1386, #1388, #1390, #1391, #1400, #1407, #1416, #1418, #1421, #1422, #1427,
    #1428, #1430, #1444).

### HTML and statutes

- HTML pages: site chrome (banner, search, breadcrumbs, page header and footer) is dropped before the main content is
  chosen (#1377).
- Statute texts separate an item's columns with a full-width space, as e-Gov shows them (#1406).

### Documentation

- READMEs, the skill and the guide describe isamu/chaff-corpus, precision-based rule placement and how to report a
  wrong finding (#1450).
- Landed through #1266, #1267, #1282, #1296, #1369, #1395, #1423 and #1449.

## 0.35.0 — 2026-10-16

chaff now has a companion repository of real documents with judged findings, isamu/chaff-corpus, and this release is
mostly what judging them taught: false positives found on real contracts, staff handbooks, government guidance, company
rules and securities reports are fixed rule by rule, and rules are now placed by their judged precision on those
documents (`yarn rules:precision`). New planted sets cover release notes and incident reports.

### Rules

- Fewer false findings on real documents:
  - undefined-acronym: outline labels, numerals, placeholders, capital words, document-number labels, company forms,
    citations, carriers, address parts; definitions in lists, party labels and name lines; a lone unexpanded acronym is
    still reported where the document spells acronyms out (#1198, #1214, #1221, #1248, #1249).
  - dangling-reference: plain-text contract headings, labels in a section's text, section-N names, spaced document names,
    list-written paragraphs and quoted statutes (#1240, #1241); reference-title-mismatch: scope notes and section lists
    (#1193, #1204).
  - party-role-name, defined-name-repeated, undefined-term: party labels with "together with", each/collectively labels,
    names shown by the words around them (#1226, #1250, #1255).
  - vague-word-density, requirement-smell, vague-deadline: legal terms of art, bounded "as soon as possible", "not later
    than" (#1251, #1252, #1253).
  - contraction-consistency compares each contraction with its own full form (#1209, #1238); title-case-consistency,
    name-variant and orthographic-variant leave names, groups, capitals passages and noun/verb spellings alone (#1200,
    #1203, #1210, #1244, #1245).
  - max-kanji-continuous: organisation names and titled names (#1199, #1229); latin-spacing: label and value pairs (#1201).
  - numbering-gap, heading-numbering-mix, heading-end-punctuation-mix, all-caps-shouting: HTML blocks, bracketed and
    indented lists, page titles, front and back matter, captions (#1202, #1212, #1213, #1224, #1225, #1227, #1254).
  - fact-conflict, date-without-year, request-without-deadline, concrete-evidence-density, ngram-repetition,
    repeated-sentence-ending, unfilled-placeholder, unbalanced-bracket, max-sentence-length, sentence-rhythm: worked
    examples, heading years, relative timings, questions and instructions, FAQ answers, parallel definitions, template
    sections, inch marks, page markers, list items (#1197, #1205, #1206, #1207, #1208, #1211, #1215, #1243, #1247, #1256).
- Japanese sentence splitting pairs a bracket closed in the other width, `(1）` (#1239).
- reference-number-variant reads incident, postmortem and ticket numbers; time-order compares an incident's start with
  its detection (#1195, #1217); due-before-issue reads release and end-of-support dates (#1196).

### Grade

- `grade()` takes `expect` and `task`, as `chaff grade` does (#1192).

### Tools

- `yarn rules:precision`: per-rule, per-genre judged precision from isamu/chaff-corpus, recorded in
  `corpus/rules-precision.json`, turns a rule off where it is rarely right (#1242).
- Workflows that run isamu/chaff-corpus on chaff PRs and keep one issue per open corpus case (#1218, #1219).
- Planted sets for release notes and incident reports (#1189, #1190).
- Landed through #1194, #1216, #1222, #1228 and #1246.

## 0.34.0 — 2026-10-14

`chaff grade` can now score an LLM benchmark: the rubric lives in its own YAML or JSON file (`--rubric`), each question
can carry its known answer (`expect`: facts that must appear, facts that must not), and one rubric can hold a different
standard per question type (`tasks`). Totals stated before their breakdown, dates in the wrong order for the kind of
document, an audit date on a signature line, and condition 時 in legal drafting are now caught; many false findings in
paperwork, tables and code blocks are gone.

### Rules

- New: toki-as-condition, 「…た時は」 used for a condition in legal genres (#1169).
- total-mismatch reads a total stated before its breakdown, after a colon or dash or in the next sentence (#1162).
- due-before-issue reads some date pairs only in the document kind the title or a field names (#1158), an auditor's
  signature line as the audit date (#1181), and a payslip's pay date against the start of its pay period (#1142).
- name-variant reads kana given names, readings of given names, voiced kana in company names, end-letter slips in
  English names and ending slips in company names (#1150, #1155, #1161).
- fact-conflict reads an entry age limit and a dependants count written as a sentence (#1163).
- reference-number-variant reads a product document's own model code (#1152).
- closing-balance-mismatch reads dated balance labels and a unit in the column heading (#1156).
- Fewer false findings: fact-conflict does not compare unit prices per distance or time, or the unit-price and amount
  columns of one row (#1137, #1149), nor values in a fenced code block (#1143); total and tax rows whose label follows
  blank cells are read, and a bracketed note must end the label (#1144, #1146, #1148); latin-spacing does not count
  separators in numbers and field values (#1139); list-item-form-mix reads imperatives at an item's start (#1140);
  heading-echo skips a first sentence that states something (#1151); forms, piece counts, defining names and code
  names are not findings (#1145); jargon / prefer match inflected verbs (#1154).
- Genre suggestion: paperwork is told business/report, quotes business/proposal (#1147).
- Profiles: listing and other profiles are chosen when their fact lines are list items, 「・」 bullets or bold labels
  (#1164, #1172).

### Grade

- `chaff grade --rubric <file>`: a rubric in its own YAML or JSON file, recorded in the stamp (#1171).
- `expect: { facts, absent }` per item, matched as compare facts (#1174).
- Rubric `tasks:` with item `task`, one standard per question type (#1183).

### Plugins

- A plugin word-list entry keeps its `genres`, for word rules, code rules and `doc.lexicons` (#1165, #1177).
- A word rule with no replacement says "A word to avoid" instead of offering an empty spelling (#1170).

### Docs

- The AI evals guide has a section on scoring an LLM benchmark (#1186).
- The configuration guide names the bundled property-sale profile (#1159); the README leads with chaff (#1175).

### Tests and tools

- One shared stated-amounts reader for five amount detectors, proved behaviour-preserving (#1168, #1179).
- Planted sets re-planted where a plant hit a deliberate exclusion or another plant (#1153, #1185).
- Landed through #1141, #1157, #1160, #1166, #1173, #1176, #1180, #1182 and #1187.

## 0.33.0 — 2026-10-13

A fee or amount whose label states its formula ("3% of the sale price plus 60,000 yen, tax included") is now checked
against that formula, and numbered instalments against the one fee they split. Fewer false findings in letters,
contracts and technical writing: a greeting after a letter's date and address block, a Japanese email that opens with
このたびは, 時 and とき used for different meanings in legal drafting, and a file name after an article. The site's home
page now shows real output, what chaff does and does not do, and how it compares; the guide explains numbers and dates
that disagree and the paperwork chaff now reads.

### Rules

- New: formula-amount-mismatch, an amount that is not what its label's formula gives (#1131).
- installment-total-mismatch reads numbered instalments (第1回 / 1st payment) against the fee stated in the section
  (#1127).
- date-range-reversed reads a start and an end in one sentence ("starts on … and ends on …") (#1126).
- Fewer false findings: email-greeting-closing takes このたびは / この度は as a greeting (#1130); orthographic-variant
  does not compare 時 / とき and 物 / もの in legal genres (#1132); agreement-slip skips a file name or path after an
  article (#1123).

### Docs

- The site's home page made ready for a first-time reader, with real output, meta tags, a sitemap and robots.txt
  (#1129).
- Guide pages on numbers and dates that disagree, and on money and everyday paperwork (#1133).
- `--compact` help, fix-plan's note on experimental rules and the bundled profiles match the code (#1121).
- npm and the README point at the landing page (#1135).

### Tests and tools

- Landed through #1125 and #1134.

## 0.32.0 — 2026-10-13

chaff now checks the paperwork of money and everyday life: payslips, expense reports, bank and loan statements, tax
statements, insurance policies and claims, utility and phone bills, medical bills and checkup reports, warranty cards
and recall notices, orders and delivery notes, shipping papers, tenancy and property settlements, tuition and school
trip notices, transcripts, timesheets, points statements, treasurers' reports, bookings, tickets, banquet and
renovation quotes, price lists and earnings reports. A net amount is checked against its gross and deductions, a
balance against the rows that lead to it, interest against balance and rate, a ratio, a BMI or a grade-point average
against the figures beside it, and a meter's readings against its usage. Booking, member, contract and other reference
numbers written two ways are caught, and many more pairs of dates are read for their order.

### Rules

- New: annual-pay-mismatch, an example annual pay that is not twelve months' pay plus the bonus (#909).
- New: annual-holidays-mismatch, annual days off fewer than the weekly days off give (#912).
- New: ratio-mismatch, a margin its numerator divided by its denominator does not give (#919).
- New: revision-direction-mismatch, a forecast said to be revised upward whose table goes down (#921).
- New: table-unit-mix, a results table that mixes scales of amount (#922).
- New: period-label-conflict, a period other than the one the title reports, including a tax year (#923, #1017).
- New: meter-usage-mismatch, a utility bill whose readings' difference is not the usage (#936, #962).
- New: deductible-exceeds-limit, a deductible larger than the most paid (#939).
- New: period-multiple-mismatch, an amount said to be N monthly payments that is not N times the monthly one (#940).
- New: reference-flag-mismatch and reference-unit-mismatch, a lab result flagged against its reference range, or
  given in another unit than the range (#943, #944).
- New: bmi-mismatch, a BMI the height and weight beside it do not give (#945).
- New: period-part-exceeds-whole, a part of a period longer than the period (#951).
- New: serial-range-reversed, a serial or lot number range that ends below its start (#968).
- New: running-balance-mismatch, a running balance the row above and this row do not give (#978).
- New: installment-total-mismatch, payments × count that is not the total of payments (#979).
- New: product-exceeds-maximum, an amount per use times the uses over the stated maximum (#882).
- New: reference-number-variant, a booking number with two characters swapped (#987); it reads employee, student,
  order, invoice, patient, contract, registration, quote, account, policy and member numbers, vehicle plates, item
  codes, and numbers written in spaced groups (#997, #1007, #1024, #1035, #1042, #1051, #1056, #1069, #1072, #1089).
- New: reference-number-repeated, the same receipt or invoice number on two rows of one itemised table (#996).
- New: net-amount-mismatch, a net amount that is not the gross minus the deductions (#992); it reads taxable amounts,
  deposit settlements, insurance claim settlements, tuition notices and the parts of a deduction (#1014, #1033,
  #1076, #1086, #1104).
- New: cumulative-below-current, a cumulative figure lower than this period's (#993).
- New: delivered-over-ordered and backorder-mismatch, one row of an order quantity table (#1003).
- New: gpa-mismatch, a grade-point average the course rows do not give (#1005).
- New: net-over-gross, a net weight larger than the gross weight on one row (#1023).
- New: share-amount-mismatch, an amount paid that is not the stated share of the total (#1030).
- New: currency-column-mix, one amount in another currency in a column of amounts (#1031).
- New: closing-balance-mismatch, a closing balance that is not opening + deposits − withdrawals; it reads points
  statements and a treasurer's carry-over (#1071, #1090).
- New: interest-mismatch, interest that is not the stated balance times the stated rate (#1073).
- New: discount-rate-mismatch, a tier discount the list price and the tier price do not give (#1077).
- New: variance-mismatch, a budget-versus-actual variance that is not the difference (#1093).
- New: tier-threshold-mismatch, a stated tier whose member's points or nights fall outside its band (#1100).
- due-before-issue reads many more labelled date pairs: an application deadline and its posting, an earnings call and
  the period end, checkup reports, warranty registration, recall requests, a loan's first payment, bookings, pay
  dates, trip returns, deliveries and orders, transcripts, tax statements, shipment and arrival, a medical visit and
  its bill, admission and discharge, a tenancy's move-in, notice and move-out, a car's service and next inspection,
  construction start and handover, a service, validity or statement period, an insurance claim and its incident,
  納入期限 and 納付期限, an audit before the financial year ends, two date columns in one table row, and a sale's
  settlement or a quote's validity (#905, #925, #946, #965, #977, #982, #990, #1001, #1009, #1022, #1027, #1041,
  #1048, #1055, #1063, #1070, #1075, #1084, #1094, #1102, #1110).
- deadline-after-event reads a ticket order's payment deadline and a trip's departure (#1044, #1050, #1120).
- line-amount-mismatch reads m³ quantities, hourly and mileage tables, delivery note columns, a medical bill's points,
  monthly rent × months, tickets and head counts, pack prices, daily benefits, tuition credits, a price × count in
  brackets, settlement prorations and land price per area, points earned, and a cost per head (#935, #995, #1020,
  #1025, #1036, #1043, #1065, #1074, #1083, #1096, #1107, #1112, #1116).
- total-mismatch reads container counts, a total named by its column or its span (控除合計, Total credits earned,
  年間合計, 年額), a listed total closing a table, 9時間30分 as hours, and Total income / expenditure / receipts (#967,
  #991, #1002, #1015, #1034, #1084, #1087, #1095).
- tax-mismatch reads tax-excluded and tax-included price columns and a service charge row (#1068, #1108).
- change-rate-mismatch reads 百万円 amounts, "rose X% to A from B" and prior / current / rate table rows (#917, #924).
- duration-mismatch reads lengths written before their noun, the marked start and end among three dates, and
  timesheet rows; time-range-reversed reads timesheet columns and a.m./p.m. slips; time-order compares labelled pairs
  of times and banquet times in Japanese (#915, #956, #1097, #1092, #1046, #1105).
- fact-conflict reads lengths of time, ages, rates with words around them, warranty lengths, floor areas, days in
  hospital, counts against a table's count column, odometer readings and data used, and compares a table row with a
  sentence naming it (#908, #910, #942, #963, #972, #973, #980, #1016, #1029, #1037, #1047, #1058, #1066, #1078).
- name-variant reads katakana product names, company names with a hiragana head, a kana slip or 社, name kanji with no
  known reading, spaced Japanese full names, a lookalike kanji, a surname after a person label, a given name after
  "to", a person field's spelling as the usual one, and a signature or address block one line at a time (#880, #907,
  #948, #953, #960, #988, #1006, #1028, #1049, #1059, #1099, #1106, #1118).
- contact-variant reads an address in a two-column table row; phone-number-variant reads numbers after a desk's name
  (#1103, #969).
- elapsed-years-mismatch checks an age against a labelled birth date and its as-of date in either order;
  impossible-date reports an era year and a bracketed Western year that disagree (#947, #1004, #941, #928).
- date-outside-period reads claim, billing and rental periods; date-range-reversed reads a bare "to" after a span label
  and a range with the year on one end only; a stated period is read from a key-value table row (#998, #966, #1117,
  #955).
- Units: clinical concentration units, m2 / km2 / sq.m., a Latin unit only at a word boundary, every currency notation
  and a lexicon unit word in any case in the structure tree, and m² after NFKC in scaled-quantity-mismatch (#957,
  #1039, #975, #934, #964, #950).
- Messages write computed dates and durations readably (#913, #916).
- Fewer false findings: dates whose year the reader can tell, recurring days and example dates (date-without-year);
  spaces between names and beside booking numbers (latin-spacing); お客さま; a day count in brackets after a range;
  numbered cases; a bare plural at a sentence's head; a closing signature line; blanks on total rows; Week 1 as a
  heading number; a per-row rate column in percent-sum-mismatch; a reply-by date in running text; two ordinary words
  one letter apart; open offers to take questions; a greeting past a letter's header; Grade 5 students (#920, #929,
  #926, #983, #937, #938, #949, #952, #954, #981, #1091, #1085, #1088, #1053, #1113, #1114, #1115).

### Docs

- A plain rule reference for non-engineers: short summaries, example first, details collapsed (#918).
- The skill brought up to date with the CLI (#1119).
- The README reads English first, and English output carries no Japanese (#1122).

### Tests and tools

- Planted sets for specification sheets, earnings reports, insurance, utilities, checkups, warranties, recalls, loans,
  bookings, payslips, expenses, orders, transcripts, tax statements, medical bills, shipping, tenancy, tickets, vehicle
  service, renovation, phone bills, price lists, bank statements, claims, tuition, timesheets, points, treasurers'
  reports, settlements, banquets and school trips (#879, #914, #930, #931, #932, #933, #958, #974, #976, #985, #986,
  #999, #1000, #1013, #1019, #1021, #1032, #1038, #1045, #1054, #1057, #1060, #1061, #1062, #1079, #1080, #1081,
  #1082, #1098, #1101, #1109).
- A planted mistake may name the line it pairs with; `yarn planted` fails only on a regression and prints an
  improvement (#1010, #1012).
- Planted scores recorded and corrected (#961, #970, #994, #1008, #1011, #1018, #1026, #1040, #1052); a test that
  ratio-mismatch reads every currency notation in prose (#927).
- Internal: ratio-mismatch and deductible-exceeds-limit read prose amounts from the structure tree; lab-table rules
  share one heading reader; line-amount-mismatch uses the shared superscript reader (#959, #971, #989).
- Landed through #911, #984, #1064 and #1111.

## 0.31.0 — 2026-10-10

chaff now checks rental listings, product specification sheets, dosage leaflets, recipes, event notices and privacy
policies. Amounts that should add up are checked in grams, millilitres and metres as well as money; a walking time
against its distance, a floor-plan code against the rooms listed, a deposit in months against the rent, a battery's
runtime against its capacity, and a dosing interval against the count a day. Measured values are compared
between a table and the text, with a decimal agreeing within its last written digit.

### Rules

- New: walk-time-distance-mismatch, with a `listing` document profile that holds the 80 m per minute standard (#890).
- New: layout-code-mismatch, a floor-plan code (2LDK, 3 bedrooms) against the rooms listed (#892).
- New: rent-multiple-mismatch, a deposit or key money whose amount is not its months of rent (#897).
- New: capacity-runtime-mismatch, a runtime longer than capacity ÷ consumption (#900).
- New: quantity-range-reversed, a measured range whose upper end is below its lower end (-10〜-40℃, 5–2 kg) (#902).
- New: interval-count-mismatch, a minimum interval between doses and a count a day that cannot both hold (#884).
- New: time-range-reversed, deadline-after-event, count-over-capacity, scaled-quantity-mismatch, contact-variant,
  step-time-sum-mismatch, date-stamp-order, unlisted-item-used and range-band-mismatch (#876).
- total-mismatch adds mass, volume and length with unit conversion, and reads a total label with a qualifier
  ("Total per month", "Monthly total") (#878, #888).
- unit-mismatch reads areas (㎡, 坪, sq ft), inch as "in" beside a size word, and Japanese values written as
  「幅は 14 cm です」; fact-conflict reads measured values (#883, #898, #899).
- due-before-issue reads a move-in date before a listing date, as labelled date pairs from a lexicon (#889).
- name-variant reads building names, ヶ / ケ / が inside a name, and a model number written two ways (#894, #896, #901).
- orthographic-variant counts table body cells; date-outside-period leaves after-term work (成績発表, grades released)
  silent and takes a term's year for a deadline without one (#886, #893).
- Fewer false findings: a katakana term inside a longer katakana name, contact lines, time lengths with an empty
  lexicon (#881, #885, #887), and the precision fixes in #876.

### Tests and tools

- Planted sets for rental listings, job postings, events, policies, recipes and dosage (#877, #903, #876).
- A test that place names in table cells are compared by reading (#891).

## 0.30.0 — 2026-10-09

Every mistake in the planted sets is now caught, with no finding on their clean documents. New checks cover
itineraries, meeting minutes, job postings and syllabi: connection times, required skills listed again as preferred,
parties listed in the reverse of a contract's order, working hours and sessions × length, and a function's return type
stated two ways. Names are compared inside tables, place names and reordered names are read, and English contracts
get the undefined-term check.

### Rules

- New: return-type-mismatch, one function's return type stated two ways on a page (revives #785) (#846).
- New: connection-time-short, a connection shorter than the travel time the document states (#846).
- New: required-listed-as-preferred, a skill listed both as required and as preferred (#846).
- New: party-order (ja), parties listed in the reverse of a contract's usual order (#846).
- New: duration-product-mismatch, sessions × length against a stated total; duration-mismatch checks working hours
  against start, end and break (#830).
- name-variant reads table cells with readings, place names in cells, surnames a few letters apart with the same given
  name, and names written with their words reordered (#821, #846).
- date-order breaks a swapped-neighbour tie with the versions or the gap; date-range-reversed reads a bare "X to Y"
  after a period label or between weekday dates; date-outside-period compares deadlines with the document's term (#846).
- undefined-term reads English contracts, narrowly (#846).
- undefined-acronym reads a capitals word used as a preposition or verb as emphasis (AFTER, DID), and every headword of
  a glossary as defined (#846).

### Tests and tools

- Planted sets for itineraries, meeting minutes and job postings, and syllabi (#812, #815, #826).
- Majority-decided plants made provable under their rules; 公用文 kana kinds scored against kana-function-word; the
  English undefined-term plant made provable (#832, #846, #847).

## 0.29.0 — 2026-10-08

chaff now checks API documents, invoices and quotes, press releases, public notices, itineraries, meeting minutes and
syllabi as well as contracts: a
parameter table against its signature, a deprecated name still used in an example, an install pin against the release
list, tax and line amounts in invoice tables, a due date before the issue date, a summary's change against the body's
two conditions, and an opening's event date against the body's. Japanese text reads ISO dates, changelog headings are
read as a sequence of dates and versions, and many false findings on statutes, READMEs and guides are gone.

### Rules

- New: parameter-table-mismatch, deprecated-option-used, undefined-function-call and default-value-mismatch for API
  documents (#786).
- New: version-order, a changelog version out of order; numbering-gap leaves version headings alone (#770).
- version-mismatch compares an install command's pinned version with the document's release list (#790).
- New: tax-mismatch, line-amount-mismatch and due-before-issue; amount-scale-consistency and
  currency-notation-consistency read amounts in tables (#764). line-amount-mismatch skips a quantity in another unit
  than the price is per (#788).
- New: nado-closed-list, a list left open by 等 or etc. that a limit closes (#768).
- New: phone-number-variant, one phone number written with two neighbouring digits swapped (#771).
- New: number-word-figure-mismatch, a number in words and its bracketed figure that disagree ("six (7) months",
  金参拾万円（30,000円）) (#809).
- New: undefined-term, a Japanese term written with the prefix of the document's defined terms (本成果物) but defined
  nowhere (#805).
- New: obligation-without-deadline, a timed duty with no deadline in a contract that gives its others one (#801).
- New: time-order and arrival-before-departure, a time out of order in a day's schedule and an arrival before its
  departure (#814).
- New: date-outside-period, a dated item outside the stated period (#818).
- New: amount-range-reversed, an amount range whose upper end is below its lower end (#824).
- duration-mismatch checks the nights of a stay against its dates (#813).
- due-before-issue reads action items due before the meeting in minutes (#823).
- name-variant reads place names ending in a place word (#819).
- announced-count-mismatch counts attendees, and names listed on one line (#820).
- summary-fact-mismatch reads a decision (とする。, set at) as the item's value (#822).
- total-mismatch adds up 単位, コマ, credits, units and sessions (#827); percent-sum-mismatch reads a column headed 割合
  or Weight as shares of a whole (#828); numbering-gap reads 第N回 / Week N schedule runs (#829).
- New: quote-unnamed-speaker, a quotation in a press release or report given to a role with no name ("said an
  analyst") (#800).
- summary-fact-mismatch pairs a summary's change with the body's two conditions (#775) and compares the opening's
  event date with the body's (#791).
- date-order reads dates in a run of sibling headings (#787) and points at the date out of place, the first one too
  (#795, #803).
- name-variant reads company names written two ways (#796) and variant-character names without an honorific (#721).
- very-adjective, uncomparable-graded, wordy-phrase and sentence-initial-conjunction-run check Japanese documents too;
  doubled-nado checks English documents too (#738, #749, #755, #760).
- quote-without-source reads block quotations given to someone by a dash line (#731) and leaves out wording advice
  (#769). `chaff cite` reads a claim with no address as anywhere in the source (#724) and checks quotations against a
  web page with `--url` (#759).
- ai-score counts the composite's signals firing together as one more sign (#726).
- New: kana-function-word, helper verbs and formal nouns that 公用文 writes in kana (〜て下さい, 〜て頂く, formal 事);
  on only under the koyobun style, through a new `opt_in` rule field (#797).

### Fixes

- Japanese text reads ISO dates such as 2026-10-02, and 2026年（令和8年）9月4日 as one date (#784).
- connective-hierarchy looks for the inner level in the outer word's own clause (#804).
- defined-term-form runs on statutes (a quoted term there talks about the term itself), reads multi-word terms in
  lower case, and reports a defined term made longer (文書管理責任者 for 管理責任者) (#802).
- duration-mismatch reads a length written "six (6) months" (#806).
- orthographic-variant compares compound heads without okurigana apart (取扱事業者 beside 取扱い) (#816).
- undefined-acronym reads a state code after a place name as a place (Chicago, IL) (#817).
- latin-spacing does not count the space between a building and its floor (#825).
- requirement-smell reads 等 inside a name the document defines as no open list (#772).
- unbalanced-bracket reads an opener quoted as the last character of a quotation as text (#774) and skips a numbered
  label inside an aside (#792).
- heading-echo: a sentence that points to where the content lives is not an echo (#783).
- heading-numbering-mix reads a number followed by code or a quote as a number (#782).
- unqualified-superlative reads a relative clause before the superlative as its scope (#789).
- announced-count-mismatch reads "the following three documents:" (#776).
- common-acronym lists acronyms every general reader knows, such as DOI, ISO, UTC, SMS, FAX and DVD (#777, #794).
- Rule fixes from the docs review: article-sound, duplicate-definition, person-consistency, orthographic-variant,
  colloquial-opener, comparative-without-baseline, defined-term-form, one-sentence-paragraph-run, hyphen-as-dash,
  use-before-definition, unknown-word and citation-reference-mismatch (#725, #729, #730, #739, #752, #753, #761,
  #765).
- `chaff grade` and `chaff ai-score` usage messages name all their options; `--help` lists every command's own options
  (#723, #781).

### Tests and tools

- Planted sets for API documents, public notices, quotes and invoices, manuals, statutes, papers and tech blog posts
  (#722, #751, #766, #767). A planted manifest can name a style per document (#793); the reports change-rate plant is
  now a provable mistake (#799).
- Corpus and planted runs prepare the Japanese adapter as the CLI does (#798).
- version-order and date-order share one walk over sibling headings (#808); one English number-word list (#811).

### Docs

- text/CLAUDE.md's commands and working methods; the spec covers the browser entry, planted sets, the pinned
  measurement list and CHAFF_TEST_JOBS (#727, #728).

## 0.28.0 — 2026-10-07

A new rule catches an amount of one size written both with 万 or million and in plain digits, and more slips are read:
Japanese surnames written with another form of a character (斎藤／斉藤), English year counts written as words,
English summaries whose counts differ from the body, and a rate of change no longer pairs values across a change of
subject. The guide gained a page on checking in the browser, and its longest pages were split.

### Rules

- amount-scale-consistency: amounts of one size written with and without 万, 億 or million (#712).
- name-variant reads Japanese surnames written with another form of a character, or one character off (#716).
- elapsed-years-mismatch reads a count of years written as a word (#717).
- summary-fact-mismatch reads an English count with no label, matched by who counts, the verb and the thing counted
  (#718).
- change-rate-mismatch does not pair two values across an "and" that starts another subject (#719).

### Docs

- A page on checking in the browser; the playground, `ai-score`, the genre's guide, `quote-without-source` and the
  contract checks in the guide; worked examples moved to their own pages; adding-rules describes the current flow;
  `--help` lists `fix-plan --depth` and `grade --baseline`/`--compact` (#708–#711, #713, #714).

## 0.27.1 — 2026-10-07

### Fixes

- change-rate-mismatch reads the two values when the later one stands between the earlier one and the rate
  (「昨年のAから今年はB、前年比X%」, "from A to B, an increase of X%"), and no longer pairs values across a change of
  subject (「売上は…、利益は20%増えた」) (#706).

## 0.27.0 — 2026-10-07

Mistakes in technical documents, emails, minutes, reports and press releases are caught more often, measured on
planted sets for each genre (`yarn planted`). New checks compare a version in prose with the code below it and a rate of
change with its two values; dates without a year, relative days in emails, sentence breakdowns of percentages and
numbered Markdown steps are now checked too.

### Rules

- version-mismatch: a version named above a code block that the block does not use (#701).
- change-rate-mismatch: a rate of change the two values in its sentence do not give (#700).
- date-weekday-mismatch checks a date written without its year (#697); relative-date-mismatch reads "next Monday" and
  「明日」 against an email's date field (#703); percent-sum-mismatch adds a breakdown written in one sentence (#699);
  numbering-gap compares the numbers of a Markdown ordered list (#698); summary-fact-mismatch reads a value followed by
  「で、」 (#704).

### Fixes

- orthographic-variant leaves acronym-spelling capitals and capitalised function names alone; article-sound knows
  acronyms said as words (#694).

### Tests and tooling

- `yarn planted [set]` runs planted sets for contracts, technical docs, email and minutes, and reports (#695 #696).
- `yarn rules:measure` measures a pinned list of documents, so its result does not depend on a local cache (#693).
- The playground's samples show their genre's own checks (#702).

## 0.26.0 — 2026-10-06

chaff runs in the browser. `chaffjs/browser` checks a text in a web page with the same rules and messages as the
command line, and the site has a playground where a text is checked without leaving the browser. `chaff ai-score`
gives a quick AI-likeness level (low, medium, high): it counts the signs of generated text that human documents of the
same genre rarely show, and it is not a verdict on who wrote the text. Contracts get much better coverage, measured on
a planted contract set.

### Commands and settings

- `chaffjs/browser` and the playground page (#661 #662 #666 #688).
- `chaff ai-score`, with a line in the report and an `aiScore` field in `chaff grade` (#663 #664 #665).
- `by_path` that cannot be read is reported, and its shape and front matter `genre:` are documented (#689).

### Rules

- Contracts: totals in a sentence (#670), defined-term variants such as 本件業務 (#677), party-role-name (#678),
  vague-deadline (#679), defined-name-repeated and date-range-reversed read more forms (#684 #685), clause titles
  matched by word (#687), and multi-name definitions in English (#682).
- quote-without-source: a quotation given to someone with no source in its paragraph (#691).
- English: date-without-year, demonstrative-opener-run (#657 #658). Japanese: weasel-word, cliche (#659 #660).

### Fixes

- A chapter reference in a one-chapter file points at another file (#680); unbalanced-bracket keeps the bracket after
  a URL in code (#681); no-mixed-desumasu skips bold run-in labels (#683); orthographic-variant leaves readings, kana
  suffixes, cut katakana and idioms apart (#686).

### Docs and tests

- The three READMEs are tidied and link the playground (#668); a planted contract set measures recall per mistake kind
  (`yarn contracts`, #669).

## 0.25.0 — 2026-10-05

Three more rules: Japanese conjunction levels in legal and official writing, a missing space after a comma in English,
and a Japanese paragraph left without its final 。.

### Rules

- connective-hierarchy: 並びに with no 及び inside it, and 若しくは with no 又は (#651).
- missing-space-after-comma: a comma joining two English words with no space (#653).
- missing-final-period: a Japanese paragraph without 。 where the document's other paragraphs end with it (#655).

### Docs

- The skill no longer says `custom_rules` types are coming later, and shows a complete `words` rule (#654).

## 0.24.0 — 2026-10-05

Fewer false alarms and more rules. Examples quoted in prose (a date, a definition, a chat mark, a word under
discussion) are no longer read as mistakes, and the cross-document rules are now measured and run by default whenever
chaff checks two or more files. New rules catch characters that only look ordinary, letters left inside Japanese words
by the input method, numbers and units spaced two ways, and comparisons with nothing to compare against.

### Rules

- numbered-generic-heading (#643), comparative-without-baseline (#644), unit-spacing-consistency (#646),
  lookalike-character (#647), ime-residue (#648), calendar-name-case (#649).
- The cross-doc rules are measured on each publisher's documents as one set and run by default (#641).

### Fixes

- agreement-slip reads a noun-only -ing form as the subject (#634); heading-command-missing finds a command run under
  its package name (#635); unknown-word knows "eval" (#636).
- Definition rules read a quoted example as a mention (#637, #642); chat-citation-residue and ai-tell skip marks that
  prose only names (#638, #642); undefined-acronym skips a reference list's venues (#639); date rules skip a date quoted
  alone as an example (#640).
- yori-as-from reads a compound action noun as the head (#645).

## 0.23.0 — 2026-10-04

When a document's genre is set, chaff now prints the genre's guide before the findings: what a good document of that
kind must achieve and what a reader checks first, with the rules that matter most for it. It is written as an
instruction an AI can rewrite against, and `fix-plan` puts it first. The bundled text is the default; chaff.yaml,
styles and rule packs can add to it, replace it or turn it off.

### Commands and settings

- Genre guides as data, customisable with `guide:` (add, replace, off) in chaff.yaml, styles and rule packs (#623).
- The guide in the text report, JSON, SARIF, `fix-plan` and the skill; `--no-guide`; a commented example from
  `chaff init` (#631).

### Rules

- figurative-density, decorative figures piled up (#613); ellipsis-consistency (#616).
- Larger word lists for known-misspelling, misconversion, wordy-phrase, redundant-expression, idiom-misuse, cliche,
  nonstandard-word, vague-word-density, weasel-word and translationese-density (#625–#630).

### Docs

- Configuration, documents-by-kind and AI pages show the guide and how to change it (#632).

## 0.22.0 — 2026-10-04

Teams can ship rules without writing code. A rule pack is a folder or npm package of YAML rules, word lists and
styles; `chaff init --plugin <name>` scaffolds one and `chaff plugin-test` checks each rule against its own examples.
Many new rules check numbers, references and Markdown that does not render as written, and English usage.

### Commands and settings

- YAML-only rule packs (#593, shipped in 0.21.0 and announced here); `chaff init --plugin` and `chaff plugin-test`,
  with two sample packs tried end to end (#596).
- `CHAFF_TEST_JOBS` caps how many test processes run at once (#608).

### Rules

- Numbers and references: ordinal-suffix-mismatch, share-over-hundred (#595), currency-notation-consistency (#597),
  range-notation-consistency (#601), footnote-mismatch (#602), step-reference-missing (#604), toc-heading-mismatch (#612).
- Markdown and headings: heading-end-punctuation-mix (#598), list-marker-mix (#600), table-row-overflow,
  unclosed-code-fence, unrendered-emphasis (#605).
- English usage: less-for-fewer (#599), numeral-sentence-start (#603), nonstandard-word (#606),
  uncomparable-graded (#607), which-that-consistency (#609), cliche (#610), dangling-participle (#611).

### Docs

- Guide pages no longer say rules need `--experimental`; the commands table covers every `--help` flag; adding-rules
  explains placement by `yarn rules:measure` (#614 #615 #617 #618 #619).

## 0.21.0 — 2026-10-03

Most rules now run by default. `yarn rules:measure` measures how often each rule fires on human documents of each
genre group; a rule that fires rarely runs at its normal level, a useful but noisier one runs at `info`, and a rule
that fires on most documents of a group is off there with the reason. `--experimental` is left only for rules not
measured yet. Limits that were wrong for a genre were retuned instead of turning the rule off.

Rules have one DSL. Bundled rules, `custom_rules` in chaff.yaml and plugin rules take the same YAML fields, and a
rewrite carries a depth (`light`, `structure`, `register`) that `chaff fix-plan --depth` selects.

### Commands and settings

- Default placement by measurement, `yarn rules:measure --apply`, and per-genre limits (#574 #575).
- One rule DSL for bundled rules, `custom_rules` and plugins (#591); `rewrite.depth` and `fix-plan --depth` (#583).
- A rule's genre offs live in its own file as `off_for` (#587).
- Every subcommand honours `--help`; hints say `npx chaffjs` (#571).

### Rules

- Dates and times the calendar or clock does not have: impossible-date, impossible-time (#581).
- Links and images: bare-url-mix, link-text-url-mismatch, image-file-name-alt (#582).
- Japanese clause shapes: repeated-sentence-ending, tari-unpaired, adverb-without-negation, yori-as-from,
  colloquial-opener (#584).
- Keigo: humble-for-others, baito-keigo (#548). Requests: request-without-deadline (#552).
- Marks: quote, bracket and ！？ consistency, sentence spacing, hyphen as dash, e.g. form, all-caps shouting (#556).
- Genres: email and letters (#565), technical documents (#568), contracts (#569).
- Across files: cross-doc-fact-conflict, cross-doc-duplicate-definition (#561).

### Fixes

- `oxford-comma-consistency` declares that it reads tokens, so it no longer finds nothing when it runs alone (#585).
- `empty-list-item` no longer overflows the stack on deep lists; `request-without-deadline` declares the dates it
  reads (#574).

### Docs and CI

- Guide pages run the rules by default; screens and their not-run rows are generated (#570 #576 #588).
- CI runs its jobs in parallel with the tests split into parts, and caches `node_modules` (#589 #590 #592).

## 0.20.0 — 2026-10-03

chaff checks far more kinds of mistakes. Contradiction engines compare facts, totals, units, durations, relative dates,
references and definitions inside one document, and a cross-document pass compares the files of one run. Rules for
spelling, misconversion, idioms, redundancy, translationese, vague words and links, blanks, missing units and
years, and many consistency checks (dates, numbers, headings, tables, person, orthography) were added. Genre checks
cover academic papers. `yarn rules:measure` measures each rule on human documents; the default placement it drives
lands in the next release.

`chaff grade` grades model outputs deterministically for AI evals: a `grade:` rubric, `--baseline` regressions,
variants (prompts or models) side by side, and an answer's facts checked against the retrieved passages. `chaffjs/grade`
exposes the same to eval frameworks, with examples for promptfoo, autoevals, evalite, Langfuse, DeepEval, Ragas,
Inspect AI and OpenAI Evals.

### Commands and settings

- `chaff grade`, the `grade:` rubric, `--baseline`, variants side by side and `contexts` (#504 #508 #514 #518 #522 #577 #578).
- `chaff outline` structure block and the structure measures with a human baseline (#511 #512); `fix-plan` structure targets (#513).
- `chaff enable <rule>` (#537); `include:` and `--include`, and YAML files checked by their string values (#533).
- `compare --distinct` lists a cut heading (#486). A chaff.yaml that is not YAML names the file, line and column (#529).
- A baseline shelves the same findings on every OS (#572).

### Rules (experimental)

- Contradictions: fact-conflict, summary-fact-mismatch, unit-mismatch, duration-mismatch, elapsed-years-mismatch,
  relative-date-mismatch, reference-title-mismatch, reference-topic-missing, absolute-exception (#489 #493 #497 #501 #505 #524).
- Across files: cross-doc-broken-link, cross-doc-term-variant (#558 #559 #560).
- Sentences and paragraphs: bracket-nesting, clause-chain, topic-predicate-distance, one-sentence-paragraph-run,
  paragraph-restatement, max-ten, teki-overuse, adversative-ga-repeat, demonstrative-opener-run (#502 #506 #525 #554).
- Words: known-misspelling, misconversion, unknown-word, idiom-misuse, redundant-expression, translationese-density,
  wordy-phrase, weasel-word, homophone-slip, sentence-initial-so, doubled-nado, vague-word-density, katakana-density,
  article-sound, very-adjective, orthographic-variant (#490 #494 #530 #531 #532 #546 #547 #549 #553 #557).
- Consistency: person-consistency, number-style-consistency, table-header-variant, date-format-consistency,
  heading-numbering-mix, list-item-form-mix (#515 #520 #521 #523 #536 #544).
- Shape and blanks: no-lead, title-length, empty-table-cell, empty-list-item, number-without-unit, date-without-year,
  vague-link-text, unfilled-placeholder reads TODO-style values (#509 #534 #535 #550 #551).
- Academic papers: citation-style-mix, citation-reference-mismatch, figure-reference-order, abstract-length (#563).
- Earlier in this cycle: emoji-heading and chat-citation-residue, below.

### Docs

- The npm README explains chaff as a linter and unit tests for prose, and shows how to write your own preset (#527).
- Every guide screen is checked against chaff's real output, and its count lines are generated (#564).

### New rule: `chat-citation-residue`, marks a pasted chat answer leaves (experimental)

- Reports each link or piece of text that carries a mark a chat interface leaves when its answer is pasted: a link
  ending in `?utm_source=chatgpt.com` (or `utm_source=openai`), and citation marks such as `oaicite`,
  `contentReference[`, `†source】` and `citeturn`. One is enough, at `warning`: it shows the paste was never checked.
  Code and other `utm_source` values are not read. The marks are a word list in each language package. In Qiita
  articles none appear in 2016–2021, and they appear in a small share of 2025–2026 ones.

### New rule: `emoji-heading`, headings decorated with emoji (experimental)

- Points at every heading with an emoji in it (「## 🚀 はじめに」, "## ✅ Summary") once a document has enough of them.
  It counts headings, not a density. Only characters drawn as emoji count: an arrow or ™ is text. Documentation, legal,
  academic and literary genres do not run it. In Qiita articles the shape is rare in 2016–2021 and clearly more
  common in 2025–2026.

## 0.19.0 — 2026-10-02

chaff now tells a writer, or an AI, how to fix what it finds. `chaff fix-plan` turns the findings into a rewrite plan.
Each AI-shape and readability rule carries a `rewrite:` block with a direction, examples and what to keep.
The Full rewrite mode, `chaff facts` and `chaff outline` support rewriting a whole document while keeping its facts.

Teams can extend chaff with code. `custom_rules` take `type: module`, and `plugins:` load rules, word lists and styles
from npm packages through `chaffjs/api`. New styles follow 公用文作成の考え方 (`koyobun`) and JIS Z 8301:2019.

New experimental rules find contradictions inside a document. They catch a term defined but never used, or used
before its definition. They also catch an act both required and forbidden, a name written two ways, and a later item
outside an announced list. Rules backed by papers check requirement wording, vague figure pointers and nominalized
verbs. `image-alt-text` now runs by default. The guide gains a page on using chaff for AI evals, and the README was
rewritten with chaff's own Full mode. Many false reports from real documents are gone.

📦 [`chaffjs@0.19.0`](https://www.npmjs.com/package/chaffjs/v/0.19.0) ·
[`@chaffjs/lang-ja@0.18.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.18.0) ·
[`@chaffjs/lang-en@0.17.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.17.0)

### Also in this release

- docs: Full rewrite recommends compare --distinct and three writing principles (#473)
- feat: style jis-z8301-2019 turns on vague-figure-reference, which reads clause pointers too (#475)
- feat: bold-label-list, list items led by a bold label and a colon (experimental, Japanese) (#474)
- docs: bibliography adds works on what generated text looks like, mapped to the rules they back (#481)
- fix: katakana-long-vowel under styles counts as JIS Z 8301 does, drops only -er/-or/-ar, leaves homographs (#478)
- fix: oxford-comma-consistency reads "City, State," as one name (#479)
- fix: proper-noun-density sets its English limit from human documents (#482)
- docs: chaff as an AI-eval grader (spec §29, AI evals guide page) (#492)
- feat: image-alt-text runs by default (#487)
- docs: rewrite chaff's README and npm README with chaff's Full mode (#499)
- feat: unused-definition, use-before-definition, acronym-expansion-conflict — definitions read against the body (experimental) (#491)
- feat: modal-conflict — the same act required or allowed in one sentence and forbidden in another (experimental) (#495)
- feat: name-variant — one name written in slightly different forms (experimental) (#500)
- feat: outside-announced-list — a later name outside the list announced earlier (experimental) (#503)

### `proper-noun-density` sets its English limit from human documents (#170)

- English counts per 1000 words, and the limit was the Japanese one (per 1000 characters), so the rule fired on most
  English documents in the corpus. Measured over every English corpus document and a sample of Project Gutenberg
  novels and essays, `normal` now sits at about the 95th percentile of those human documents, `strict` near the 85th
  and `relaxed` near the top. Japanese is unchanged. The measurement is in the PR.
- The generated samples of `yarn bench:ai` name fewer things than their human versions, so the rule never told them
  apart; it is a readability check, not an AI-shape one.

### `oxford-comma-consistency` reads "City, State," as one name (#170)

- The comma between a place and its US state or country ("New London, Wisconsin, and a photo of …", "Lyon, France,")
  is part of the name, not a list's comma. A NOAA release in the corpus was counted as writing an Oxford comma there.
- The names are an English word list, `place-region` (the states, D.C., some territories, the countries and the
  Canadian provinces). The comma counts as a name's only after a proper noun that is not itself on the list, and when
  the name ends at punctuation: "Texas, Florida, and Ohio" and "Austin, Texas, Boston, Massachusetts, and Denver,
  Colorado" are still lists. A name written only after a place (Washington, D.C.) is marked `position: after`.

### `katakana-long-vowel` under styles: counts as JIS Z 8301 does, drops only -er/-or/-ar, leaves homographs (#170)

- **Morae are counted before the final ー**, as JIS Z 8301:2011 Table G.3 counts: its own examples keep カバー (two
  sounds) and シャワー (a 拗音 is not a sound of its own). chaff counted the ー too, so `style: ieice` and
  `style: jis-z8301-2011` dropped the ー of カバー, エラー, カラー, レビュー and メニュー. `min_morae` now means the
  morae before the ー; its default goes from 3 to 2, which checks the same words as before. A `chaff.yaml` that set
  `min_morae` itself now reaches one mora further.
- **drop reaches only a ー after a kana of the ア row**: JIS Z 8301:2011 G.6.2.2 and its note on 学術用語 speak of the
  English endings -er, -or, -ar (ア列の長音). Words ending in ュー, エー or イー (メニュー, グレー, コピー, エネルギー)
  are left alone. The kana are a lang-ja word list, `long-vowel-drop-after`; without it drop reaches every ー.
- **keep leaves homographs**: タブ (tab) is not a dropped タブー (taboo), nor ベタ a dropped ベター. The
  `long-vowel-distinct` list gains the pairs the corpus showed under `style: bunkacho` (タブ, ベタ, エコ, ヘビ, ドラマ,
  カフェ, キャリア) and カバ; the dictionary lists both forms as separate words and cannot tell a variant from another
  word.

### Bibliography: more works on what generated text looks like

- The bibliography adds Juzek and Ward (COLING 2025) on why ChatGPT overuses some words, Sun et al. (ICML 2025) on
  the habits that tell models apart, Shaib et al. (2025) on measuring low-quality generated text, the editors' guide
  "Signs of AI writing" on the English Wikipedia, and two Japanese articles on AI-sounding writing (Zenn, Writers-hub).
  `ai-tell` now cites Juzek and Ward. The entries name the rules they back: `bold-label-list`, `emoji-heading`,
  `chat-citation-residue` and `colon-lead-in`.

### New rule: `bold-label-list`, list items led by a bold label (experimental, Japanese)

- Points at a document where many list items open with a bold label and a colon (「- **速さ**：一覧が速く出ます」), the
  shape that turns an explanation into a row of equal-weight captions. It counts items, not a density, and reports once
  the count reaches the level. A label that is only code, linked or not (a list of options), is not counted. Blogs,
  business documents and speech only, and not meeting notes, whose header of labelled fields is their form. In Qiita articles from 2016–2021 the shape is rare; in articles from 2025–2026 it is common. English
  writers use it as a matter of course (handbooks, minutes, policies), so English documents are not checked.

### `style: jis-z8301-2019` turns on `vague-figure-reference`, which now reads clause pointers too

- JIS Z 8301:2019 10.6 rules out 「上記の図」 and 「以下の箇条」 alike, so the style turns the rule on.
- The rule now also points at 以下の箇条, 上記の箇条, 後述の箇条 and the like, and at `the clause below` / `the above clause`.
  It does so where the document numbers its clauses. In `chaff tree`, that is a numbered chapter or an article numbered
  at the top level (「1 適用範囲」, 第1条, "2 Payment"). A numbered list, or only dotted numbers such as a changelog's
  `## 0.18.0`, is no numbered clause. The phrases are the new lexicon
  `vague-clause-pointer` in each language. No corpus document writes one, so the corpus findings do not move.

### Full rewrite: three principles, and `compare --distinct` in the check

The skill and the guide page 「AIっぽさを直す」 / "Making AI-sounding text sound human":

- The Full mode's check runs `chaff compare <old> <new> --distinct --allow-dropped heading --allow-added heading`. A cut
  まとめ restates facts the body still holds; `--distinct` counts a fact as kept when the new text states it once.
- Three principles for writing, each with a before and after: undo personification (文化が醸成される becomes what
  people do), turn noun endings and noun chains back into sentences with a verb (「〜の発生。」), and never invent
  specifics: ask the writer, or mark the guess for them to confirm. `chaff compare` catches an added number or name but
  not added wording, so the last is the rewriter's to keep.

### `chaff fix-plan`: a plan for whoever rewrites the file

- `npx chaffjs fix-plan <file> [--experimental] [--genre X] [--json]` prints an instruction document for a person or an
  AI agent, in the document's language. It is deterministic and sends nothing anywhere.
- The plan opens with the constraints every rewrite keeps: no fact changed or added, ask the writer instead of
  inventing a specific, two passes at most. Then come the recommended mode (Light, Bold or Full) with its reason, and
  the document-level signals with the outline's numbers.
- For each rule that fired, it gives the rule's `rewrite` direction, what to keep, what to avoid, one before/after
  pair, the `ai-tell` phrase hints and the spots. It ends with the `chaff`, `compare` and `outline` commands to run on
  the rewrite.
- The skill's AI-sounding section and the guide page 「AIっぽさを直す」 / "Making AI-sounding text sound human" now start
  with `fix-plan`, and the page has a worked example in each language: a draft, its plan, the rewrite, and the checks
  coming back clean.

### Rules say how to rewrite what they flag

- A rule file may carry a `rewrite:` block per language: a `direction` (what to do with a flagged spot), two or three
  self-written `pairs` (before and after), what to `keep` (facts, conditions, the writer's certainty) and what to
  `avoid` (inventing an example, trading one stock phrase for another). chaff still never rewrites; this is data for
  the AI or the person who does.
- Filled in for the AI-shape rules and the common readability rules: `ai-tell`, `contrast-framing`,
  `stock-transition`, `announcing-opener`, `colon-lead-in`, `assistant-residue`, `closing-cliche`, `padded-intro`,
  `bold-density`, `no-em-dash`, `rule-of-three`, `sentence-rhythm`, `max-sentence-length`, `taigen-dome-in-prose`,
  `agentless-passive`, `excessive-hedging`, `empty-intensifier`, `cushion-phrase-density`, `nominalization`. A test requires it for these.
- An `ai-tell` lexicon entry may carry its own `rewrite` hint: 「時間を溶かす」 → 「時間がかかった（何に、どれだけ）」,
  「静かに壊れる」 → 「エラーを出さずに失敗する」, "delve into" → "look at, or explain".

### `dangling-figure-reference` leaves another instrument's 別表 to that instrument (#170)

- A 別表, 図 or 表 written right after another document's name or promulgation number is that document's
  (「診療報酬の算定方法(平成二十年厚生労働省告示第五十九号)別表第一」, 「…規則の別表第三」), as `dangling-reference`
  already reads 「民法第709条」. Later numbers of the same kind in the same sentence go with it (「別表第一から別表第三まで」,
  「…の別表に収載されている医薬品(…別表第2に収載されている医薬品を除く。)」). A number in another sentence, before the
  citation, of another kind, or after 「この規則の」 is still looked for in this document.
- The language package reads the name (`StructurePatterns.namedDocument`; Japanese has it, English reads "of" after the
  number as before). The Japanese `name-note` list also reads a short title in brackets before the promulgation
  number (「使用薬剤の薬価(薬価基準)(平成二十年厚生労働省告示第六十号)」), for articles as well as tables.
- Found by the corpus's 厚生労働省告示 (round 14); every finding there was another 告示's 別表.

### `ai-tell` knows more Japanese phrasing that grew after LLMs

- `ai-tell` (ja) adds 浮き彫りになる, 最大限に引き出す, 真価を発揮する, 強力な武器, ステップバイステップ, 多角的な,
  包括的な, シームレスに and 大幅に向上する, each at a low weight. Each is rare in Qiita articles from 2016–2021
  and clearly more common in articles from 2025–2026. One of them alone still says nothing; they add to the score.

### `unqualified-superlative`: the rule text no longer uses 業界最速 as its example

The summary and the example named 「業界最速」 as an unqualified superlative, but since #170 a noun joined to the
superlative (国内最大, 業界最速) is read as its scope and is not reported, so a writer following the summary expected a
finding that never came. The summary and the example now use 「最速」, and `not_flagged` says that a joined noun or a
name with で is a scope. What the rule reports is unchanged.

### `cushion-phrase-density` reads short emails

A short work email with three softeners ("I hope this email finds you well. I just wanted to reach out … Sorry to
bother you, but …") was never reported: density rules skip documents shorter than a floor, and softeners pile up in
exactly those short emails and letters. The rule now measures a short document as if it were as long as a short letter,
chosen so that at the default level the third softener is the first reported in either language (two, as in
「お忙しいところ恐れ入りますが」, are ordinary), and a single softener is never reported at any level. The density in the
message is still the document's own. `excessive-hedging` keeps skipping short documents (its stacked hedges are found in
one sentence). The English word list gains "hope this email finds you well" (and the "message" and plain forms),
"sorry to trouble", "just reaching out" and "just checking in".

### `date-range-reversed` (en) reads "from … to …"

"The agreement runs from 1 November 2026 to 31 October 2026" was not compared, though the same dates joined by
"through" were. The day-first date was read fine; "to" was the gap, left out because "moved from March 10 to March 3"
changes a date. Two new English word lists close it: `range-frame` ("from … to", "from … up to") makes a period of a
lead word right before the first date and a joint word between the dates, and a word from `date-change-word` (moved,
postponed, brought forward, rescheduled …) anywhere in the same sentence, across line wraps, makes it a change of date
instead. "between … and" is not read as a period: it also names two dates to choose from. Japanese keeps reading
から … まで with range-opener and range-closer.

### `announced-count-mismatch` (en) knows more nouns that name what a list holds

"The board made three decisions:" was not read as an announcement, though "three points:" was. The English word list
`count-counter` now also has nouns such as decisions, findings, examples, objectives, priorities, outcomes, problems,
concerns, constraints, assumptions, limitations, roles, values, sections, tools, policies, metrics
and milestones. A plural before a colon is still not enough on its own: a plural that measures ("over the past three
years:", "two hours:", "two levels:") or a verb ending in s ("Release 2 includes:", "Section 2 documents:") does not
announce a list.

### `agentless-passive` (ja) reads 「〜されることとなった」 as a predicate

「本件は検討されることとなった。」 and 「見直しが実施されることになりました。」 were not reported: the こと after the
passive looked like a noun the passive modifies (as in 「開催される BootCamp」). The new lang-ja word list
`passive-predicate-frame` (ことになる, こととなる, with も or は inside, and with 事) names the frames whose noun is part of
the predicate; the passive before one is judged like a passive at the end of a sentence. A content noun after the frame
(「検討されることとなった案」) still makes it a modifier, a bound noun does not (「〜ことになったため」), a conditional after the
frame (「〜こととなれば」, 「〜ことになると」) is not reported, and other uses of こと (「延期されることがある」) are unchanged.

### `sasete-itadaku` counts each use, and its potential and godan forms

The rule counted sentences, so 「配布させていただき、説明させていただきます。」 was one use; it is now two. It also
counts the potential and negative forms (させていただけますか, させていただけない, させていただければ) and the godan form
(入らせていただきます, 読ませていただく), which the analyser reads as other words. Two entries that cover the same
words (させていただく and せていただく) count as one use. A one-step verb with させる (見させていただく) is still not counted:
the analyser reads its させ as one word, which no entry in the word list can match.

### Docs: Writing a plugin

- A new guide page, 「プラグインを作る」 / "Writing a plugin": the two forms (a `type: module` rule, a plugin package),
  what a detector is given and returns, a step-by-step plugin, word lists and styles, testing a rule as a plain
  function, what a broken one prints, versions, security and the rules a detector keeps to, and publishing.
- Adding a rule: the Node function section shows a working `type: module` rule instead of "not yet", and the page
  names the version each way arrived in (0.18.0, 0.19.0) instead of "next release".
- House style: a plugin's style is chosen as `style: <plugin>/<style>`.
- README, the package README and chaff-spec §18.7–18.8 and §19.3 describe `type: module`, `plugins:` and
  `chaffjs/api`.

### `examples/chaff-plugin-example`: a plugin to copy

A small plugin package in the repository (not published): `example/no-tbd-dates`, a rule written in code;
`example/weasel-words`, a rule driven by the plugin's word list `example/weasel` in English and Japanese; and
`example/careful`, a house style that raises both. Its own tests run with `yarn test`, and
`test/test_example_plugin.ts` runs it through chaff. Its README says how to publish your own. The example's files are
checked with `// @ts-check` against `chaffjs/api`'s types.

### `plugins:` in chaff.yaml: rules, word lists and house styles from a package

```yaml
plugins: [chaff-plugin-foo, "@acme/chaff-plugin-house", ./chaff-plugins/team.mjs]
```

- A plugin default-exports `definePlugin({ name, rules, lexicons, styles })` from `chaffjs/api`. A rule is a
  `custom_rules` entry with `detect` in place of `type: module`, or a rule without code (`words`, `pattern`, `tokens`).
- Every id a plugin ships is prefixed with its name: `foo/no-tbd`, the word list `foo/weasel`, the style `foo/house`.
  A package `chaff-plugin-foo` is named `foo`, `@acme/chaff-plugin-house` is `@acme/house`; a plugin that declares
  another name is refused. Its rules cannot collide with chaff's.
- Plugin rules appear wherever chaff's do: findings, `explain` ("This rule comes from the plugin foo"),
  `rules --json` (`defined_in: plugin foo`), `relax`, `stet` (`<!-- stet: foo/no-tbd -->`), baseline and SARIF.
- A rule's `word_list` names one of the plugin's own lists; its detector gets it as `options.lexicon`. Where the
  plugin has no list for the document's language, the rule is listed as not run. `type: module` rules in custom_rules
  may name a `word_list` too.
- `style: foo/house` chooses a style a plugin ships.
- A package is found from the folder chaff.yaml is in, as Node finds it. A plugin that cannot be found or loaded,
  is written for another plugin API, or has a rule, word list or style that cannot be read stops the run, naming the
  plugin as chaff.yaml writes it. A rule that throws is listed as not run, naming the plugin.

### `custom_rules: type: module`: a team's rule as a small Node function

```yaml
custom_rules:
  - id: team-no-tbd-dates
    type: module
    module: ./chaff-rules/no-tbd-dates.mjs # relative to chaff.yaml
    level: warning
    name: …, why: …, how_to_fix: …, example: … # as for any custom rule
```

- The module default-exports a detector `(doc, options) => findings`, or `defineRule({ detect })` from `chaffjs/api`.
  It is loaded once before anything runs. `requires: [pos]` gives the sentences tokens.
- A missing file, a file that cannot be loaded, a default export that is not a detector and a rule written for another
  plugin API stop the run, naming the rule and the file as chaff.yaml writes it.
- A detector that throws or returns anything but findings fails on that document only: its rule is listed as not run
  with the reason and the file, and every other rule still runs.
- Loading a module runs its code. A relative path may not leave the folder chaff.yaml is in; a file outside is named by
  its absolute path. Determinism is the author's job: a detector should read nothing but the document.
- `chaff rules --json`: `custom_rule_types` is `available`, with `words`, `pattern`, `tokens` and `module`.

### `chaffjs/api`: the plugin API

A small, stable surface for writing rules in code, the first step toward `type: module` custom rules and plugin
packages. `import { API_VERSION, defineRule, definePlugin } from "chaffjs/api"`, with the types a rule author needs:
`Detector`, `Finding`, `DetectorOptions`, `RuleDocument` (sentences, paragraphs, sections, lists, links, tokens with
part of speech and lemma when the rule asks for them, word lists and markup) and the shapes they are made of.

- `API_VERSION` is 1. `defineRule` and `definePlugin` stamp it, so chaff can refuse a plugin written for another one.
- A detector reads a frozen copy of the document with only the public fields, so chaff's own shapes can change
  without breaking a plugin, and one rule cannot change what the next one reads.
- A detector returns `{ start, end?, values? }`; chaff places it, quotes its sentence and fills `{matched}`. Anything
  else is refused as a whole, with what was wrong.
- `chaffjs/plugin`, the language adapters' surface, is unchanged.

### New rule: `nominalization`, verbs hidden in nouns (experimental)

- chaff counts verbs written as nouns and carried by another verb: 調査を実施した for 調査した, 確認を行う for 確認する,
  "make a decision" for "decide", "conduct an analysis" for "analyze". It speaks only when they are dense for the
  document's length (per 1000 characters or words), at `info`. Sources: the plain-Japanese guideline for foreign
  residents (2020), the Federal Plain Language Guidelines and GOV.UK's "Use clear language".
- Japanese reads morphology: the adapter now marks a サ変 noun with `VerbForm=Vnoun` (not a symbol the dictionary files
  there), and the rule looks for it before を行う / を実施する / を実行する / を執り行う. English reads a list of phrases.
  Legal documents and literature leave it off: legal drafting writes 「…を行う」 as its register.

### New rule: `requirement-smell`, wording that leaves a requirement open (experimental)

- In a sentence that states a requirement (one that ends in しなければならない, ものとする or 〜こと; one with shall, must or is required to),
  chaff points at a loophole (可能な限り, 必要に応じて; as far as possible, if necessary), an open-ended list (等, など;
  etc., but not limited to) and "and/or" (及び／又は). Sources: Femmer et al. (2017), Berry et al. (2003) and
  ISO/IEC/IEEE 29148. It runs on specifications, contracts, manuals and FAQs; statutes, which define their 等 terms,
  and glossaries, whose 〜のこと and 〜すること define a word, are left out. The words are in each language's lexicons.

### Meeting notes leave `agentless-passive` out, press releases `proper-noun-density` (#170)

Two presets from the corpus, both for experimental rules, so the findings of a default run do not change; only the
reason in the "did not run" list does (the genre, instead of "still experimental").

- **business/meeting-notes: `agentless-passive` off.** Minutes record what the meeting did (「了承された」, "the meeting
  was held"); the actor is the meeting by the form. It fired on nearly every set of minutes in the corpus, English
  (FOMC, ASF board, Rust lang team, a TC39 agenda, Node.js TSC) and Japanese (デジタル庁 councils, 厚労省 ICD committee,
  Entaku.rb).
- **business/press-release: `proper-noun-density` off.** A release names the agency, the people quoted, the mission
  and the place; that is its news. Every English release in the corpus (GSA, NASA, NOAA) was over the limit.

The genres that existed before presets now may carry a level, but only `off` on an experimental rule; the test says so.

### `fullwidth-alnum-consistency` leaves the rest of a version number to its name (#170)

In a document that writes 第１条 in full-width digits, the 2 of 「TLS1.2」 was reported as a half-width digit. A digit run
after a dot that follows a name ending in letters and digits (TLS1, Python3, and on through Python3.12.4) is part of
that name when written in the name's width, so it is no vote on how the document writes its numbers. A decimal
(1.5), a number after a name without a dot (「EC2 8台」) and a tail in the other width (「TLS1.２」) still count.

### `latin-spacing` skips the space after an item number at the head of a line (#170)

Terms and statutes number their items with a kanji numeral and a space: 「一 JIS X 0201として規格化されている英数字」.
That space separates the number from the item, so it is no vote on how the document spaces Japanese and Latin text.
The numbers (一 to 二十, and イ, ロ, ハ … for sub-items) are the lang-ja lexicon `item-number`, in order. A number counts
as an item only where the number before or after it also opens a line, so 「十 GBまで…」 is still a quantity; only the
separating space is skipped (「二CSV」 still counts as touching).

### `dangling-reference` reads another document's articles the way terms and web databases write them (#170)

Two shapes in the round 14 documents were read as this document's missing articles:

- **Connectors written in kana.** 「著作権法第27条および第28条」: terms of service and notices write および・ならびに・
  もしくは・または, so 第28条 is 著作権法's too, as it already was after 及び.
- **A promulgation number in half-width parentheses.** The MHLW 法令等データベース writes 「保険医療養担当規則(昭和三十二年
  厚生省令第十五号)第二条の六」. The number is now skipped in either width, and a name with one is another document even
  when it ends in no kind word (「…に関する基準(昭和五十八年厚生省告示第十四号)第二条の六」). A parenthetical aside
  inside a chain (「民法第709条(同法第710条において準用する場合を含む。)、第711条」) no longer breaks it in either width (an opener and a closer of different widths are not a pair). A name
  preceded by この (「この基準(…号)第9条」「この就業規則第9条」) is still this document.

### Corpus round 14: documents of kinds the corpus had few of (#170)

Terms of service and privacy statements (GitHub's, under CC0; a ministry's 電子申請 terms and the Tokyo app's terms,
URL only), press releases and a media advisory (NASA, NOAA, a 気象庁 release that points at its own 図 and 表), a
告示 with 別表 (厚生労働省), an IRS customer FAQ, job postings (USAJOBS; a デジタル庁 posting, URL only), Japanese tech
blogs from Zenn and Qiita, API documentation and its Japanese translation (MDN, URL only), an XState API reference in
Japanese, release notes (Ruby 3.4.0 in Japanese, Go 1.23), Node.js TSC minutes, arXiv and J-STAGE abstract pages, a
recipe in Japanese and English (農林水産省 うちの郷土料理), a school's いじめ防止基本方針 and a university's course
registration notice, and Dr Jekyll and Mr Hyde. Each document's licence is in `corpus/manifest.json`.

### `style: koyobun`: 公用文作成の考え方 (2022)

- `style: koyobun` checks a document the way 文化審議会「公用文作成の考え方」 asks: a Japanese sentence over 60 characters
  (Ⅲ－3 ア: check a sentence once it reaches 50 to 60 characters), です・ます mixed with である (Ⅲ－1 イ), and a
  katakana word without its final ー (Ⅰ－3 エ). English documents keep the level's limit, since the document gives none.
- A style can set a rule's number by language under `limits:`. chaff.yaml's own level or number for the rule still wins.
- `chaff explain` now says when a number sets a rule's limit (a style's, or one written in chaff.yaml's `rules:`), and
  no longer marks a level as current then. The number is shown in the rule's own words ("一文 60 字まで").

### New rule: `requirement-modal`, and `style: jis-z8301-2019` (experimental)

- `requirement-modal` checks a provision's verb form against a house rule a team picks under `options`; with none, it
  checks nothing. `standard: jis-z8301-2019` points at a closing すべきである / すべきでない (7.3) and a closing できる /
  できない (7.4, 7.5: use してもよい or 可能である), as the Japanese Standards Association's drafting guide summarises the
  2019 edition. できる in the middle of a sentence, which JIS keeps for an ability, is left alone. `shall: must` points
  at "shall" in English and asks for "must", as the Federal Plain Language Guidelines do; a quoted "SHALL" (the RFC 2119
  boilerplate) is a mention, not a use. The forms are in each language's lexicons.
- `style: jis-z8301-2019` turns it on with JIS's forms. It does not decide the final ー of loanwords, which the 2019
  edition leaves to each industry.

### New rule: `vague-figure-reference`, 上記の図 where a number would do (experimental)

- In a document that numbers its figures or tables (図1, Table 2 at the start of a line), chaff points at a pointer by
  place: 上記の図, 下の表, the figure below, the above table. JIS Z 8301:2019 10.6 rules such pointers out. A kind the
  document never numbers is not checked, since there is no number to use. It reads the figure labels the way
  `dangling-figure-reference` does; the phrases and the kind each points at are in each language's lexicon.

### Rule pages link to the papers and standards behind them

- A rule file lists the works it rests on under `sources`, by their anchor on the bibliography page. The rule's page on
  the site lists them, and each links to its entry.

### Making AI-sounding text sound human: a Full rewrite mode (#439)

The skill and the guide page 「AIっぽさを直す」 / "Making AI-sounding text sound human" get a third mode, beside Light
and Bold. **Full** (全面書き直し) rewrites the whole document from scratch, because a Light or Bold pass keeps the skeleton
of generated text: a heading every few paragraphs, bold lead-ins, symmetric sections, a まとめ that repeats the body.

- Full is the recommended mode for `blog/*` (`blog/essay` included) and `literature/essay`, whenever
  `ai-generated-composite` fires, and when the request says 「全面的に」 or "from scratch".
- Steps: take an inventory (`chaff facts`, the old outline from `chaff outline`, the writer's claims and episodes).
  Restructure before writing: reorder, merge and split, cut restating sections and the まとめ, drop lone headings,
  turn point lists into a story, break three-point symmetry, move the writer's experience, open on the point. Show
  the old and new outline first, then write a fresh draft in the writer's voice. Check with `--experimental`,
  `chaff outline` and `chaff compare --allow-dropped heading --allow-added heading`, stop on stated criteria, and end with a before/after
  table taken from chaff's output.
- A checklist of AI patterns chaff cannot detect by machine, to check by reading.
- Worked examples (ja and en, written for the page): a blog post rewritten from scratch, with real chaff, `outline`
  and `compare` output before and after.
- The skill's description now routes 「AIっぽさをなくして」「AI臭さを消して」「人間らしく書き直して」 and "make this sound
  human" to this section.

### A NUL character no longer stops a Japanese run (#420)

- **lang-ja replaces NUL (U+0000) before analysis**, as it already did lone surrogates. kuromoji threw on it, and the
  whole run died with exit code 1 and no findings. The placeholder (U+FFFD) has the same length, so every position
  still points at the same character.
- **If the analyser throws anyway, the run goes on.** lang-ja returns that paragraph without parts of speech; rules
  that need them are listed as not run, 「言語のパッケージがこの文書を読めなかったため」 / "the language package could
  not read this document". The other rules run. Before, a document with some paragraphs tagged and some not ran the
  part-of-speech rules on the tagged part only, so the untagged part's silence looked like a pass.
- lang-en was checked the same way, with generated text full of control characters, lone surrogates and long runs; it
  did not throw. A test now runs both adapters, and the whole run, over such text.
- The NUL itself is reported by the experimental `invisible-character` rule (`⟨U+0000⟩`), now that the run reaches it.

### `chaff explain` says what each level means, not "unit: times"

`explain` printed a bare number for each level under one unit, and for most rules that unit was "times" (「回」),
including the density rules, which count per 1000 characters or words. Each level now reads in the rule's own words,
as the rule reference on the site does: `strict   up to 3 emoji per 1000 words`, `strict   1000 字あたり絵文字 3 個まで`,
`strict   up to 18 words in a sentence`. The density rules' level descriptions now name what they count (emoji, hedges,
dashes, proper nouns…), in the unit of the document's language, as their messages do since #402. A team's custom rule,
which has no level description, still shows its limits as a number of times.

### Guide: what chaff does for more kinds of document, in Japanese

「文書の種類ごとにできること」 is now a chooser: find the kind of document you have, go to its page. New pages,
written for people who have never used a command line, join the statute and report pages: 技術記事（Zenn・Qiita）,
契約書・利用規約, 仕事のメール, 議事録, 説明書・API の文書, プレスリリース・お知らせ and 論文・要旨 (`style: ieice`).
Each runs chaff on a short self-written sample with realistic mistakes, shows chaff's real screen, says what every
finding means and how to fix it, says what chaff does not check for that kind, and gives the genre and a starter
`chaff.yaml` that turns on the experimental rules the kind needs.

### `compare --distinct` compares facts as sets (#446)

`compare` counts how many times each fact is stated, so a full rewrite that cuts a summary repeating the body reported
every repeat as dropped. With `--distinct`, a fact counts as kept when the other document states it at least once; a
fact the other document never states is still dropped or added. The default is unchanged.

### `compare` reads a wrapped or bold quotation as the same quotation, and 「8時間」 as a length of time (#435, #446)

- A line break between two wide characters (`系の` / `システム`) vanishes when Markdown is rendered, but `compare` read
  it as a space, so joining the lines of a Japanese quotation was reported as one quotation dropped and another added.
  Bold marks inside a quotation (`「**終わったな**」`) were read as part of it too. Quotations and names are now keyed,
  and the team's `names:` found, without what a reader never sees, the way the rules already read the text: a line break between wide characters (not
  one next to inline code or a link's marks) and the marks of bold, italics and strikethrough. Such a change is reported
  as the same fact written another way. A plain-text document shows its line breaks, so there they still count, and a
  space actually written inside a Japanese quotation is still a different quotation.
- `8時間` was read as the time `08:00`, and `1.2時間` as `2時`. 時間 after the hour now makes it a length of time, and
  an hour that ends a longer number (`1.2`, `123`) is not read as one.

### `katakana-long-vowel` keeps フリ apart from フリー, and `colon-lead-in` counts only Japanese sentences (#434)

`katakana-long-vowel` read 「知ってるフリ」 (振り) and 「フリー」 (free) as one word written two ways. The tagger reads both
as nouns, so lang-ja now has a word list, `long-vowel-distinct`, of words that become another word with a final ー
(フリ, スキ). Those words are left out as if listed under `except`, in every `ending`. `colon-lead-in`, which runs
on Japanese documents only, also counted the English sentences inside one (`Examples include:`). It now counts only the
sentences in the document's language, as `max-sentence-length` measures each sentence by its own language.

### `doubled-punctuation` leaves a mark that closes a drawn-out one (#433)

Three or more of one mark (`...`, `、、、`) were already read as a drawn-out mark, but the mark that closes it
(`立たない...。`, `そうですね、、、。`) made the whole run a slip. One mark right after a drawn-out run is now read as its
close and not reported; two (`...。。`), or a run of only two (`、、。`), still is. This covers the transcript's `、、、。`
in every genre, so no genre rule is added for it.

### `announced-count-mismatch` reads a categorised list and the number nearest the colon (#432)

Two misreadings are fixed. When only a colon at the end of a sentence announces the list (no 以下の / following), the
colon announces the number nearest to it, so a number with another number after it is no longer taken as the count
(「これまで 1 つのページにまとめていましたが、2 ページに分けました:」). A list whose every item is a label and its members
(`- **実験的**: Slack / Discord / Matrix`) is not reported when the members, split at `/` or `／`, add up to the announced
count. Commas and 読点 are not separators: they also occur inside an item's description. A word pointing ahead still names the count whatever number follows it.

### A heading with its title right after the number is numbered (#431)

`## 7.委託`, `## 7．委託` and `## 2.Overview` were not read as numbered, so `numbering-gap` reported "6 then 8" as an
error. In a heading, a number closed by a dot (`.` or `．`) may now be followed directly by its title, unless the next
character is a digit (`1.5万人`) or a lowercase letter (`2.x 系`). In Japanese, `## 第7条委託` and `## 第2章概要` are
read too, unless what follows is hiragana (`第3条に定める`), another number (`第2章第1節`) or a joining word
(`第4条及び第5条`, `第2条若しくは第3条`). Body lines are read as before. `heading-echo` reads the same label.

### `section-length-uniformity` and `paragraph-length-variance` need enough sections and paragraphs to measure

Both rules compare lengths by their coefficient of variation. Over two or three values that number is small by chance,
so human writing looked "too uniform". In pre-2022 human Qiita articles the findings clustered in articles with two to
four sections or paragraphs. Each rule now has a `count` option: `min_sections` (default 5) and `min_paragraphs`
(default 6). With fewer, the rule does not measure, and `not_flagged` says so. On the paired samples in `yarn bench:ai`
the generated-style hits stay, and the human, rewritten and corpus false alarms of these two rules drop. Two corpus
documents (a national-park story and a government security page) lose a `section-length-uniformity` finding they
should not have had.

### `closing-cliche` reads only the end of the last section (#413)

- In a document without headings the whole text was one "last section", so 「簡単にまとめると、以下の三点です」 near the
  top, or a host's 「いかがでしょうか」 in the middle of a transcript, was reported as the closing. A long last section had
  the same problem. The rule now reads the last four paragraphs of the last section, headings or not, and never the
  document's first paragraph. A list item is not a closing.
- Why four and not only the last paragraph: in pre-2022 human Qiita articles a stock closing is often followed by a
  remark, an update note or a sign-off (「いかがでしたでしょうか。」 → 感想 → 「それではよいお年を！」). Reading only the last
  paragraph missed most of those; every finding that was really in the body sat further from the end than four
  paragraphs.

### `doubled-word` (ja) no longer reports reduplication that is the right way to write (#412)

On a set of real Japanese site articles, many of the findings were correct Japanese. lang-ja now marks these as
reduplication (UD `Echo=Rdp`), and the rule skips them:

- **A whole content word written twice**: a noun (個人個人, 一行一行, 駄目駄目, それそれ, もちもち) or an adjective in
  its plain form (えらいえらい, 若い若い). A slip is a particle or an auxiliary written twice (をを, にに, たた, がが, よよ)
  or a bound word (いるいる, さんさん), and those are still reported. A one-kanji noun (法法, 金金), a loanword
  (ユーザーユーザー, データデータ) and a run of three (早め早め早め) are still reported too.
- **A Sino-Japanese (kanji-only) noun only when it really reduplicates**: a person, a unit, a time or a place
  (個人個人, 一行一行, 時代時代, 地域地域; the lexicon `distributive-noun`), a noun the analyser reads as adverbial
  (毎年毎年, 各自各自) and the stem of a na-adjective (駄目駄目, 大変大変). Any other doubled kanji noun is a slip and is
  still reported (確認確認, 資料資料, 対応対応).
- **Katakana onomatopoeia**: a katakana word of two or three morae, with any long vowel only at its end, repeated
  where an adverb stands: before と or に, at the end of a line, or right before a verb (ムクムクと, ブスブスと,
  ババババと, ブイブイ言わせる). Elsewhere a doubled katakana word is a loanword slip (テストテストを, メモメモ。,
  ユーザーユーザー) and is still reported.
- **Laughter and one-kana onomatopoeia**: the same は-row hiragana or katakana three or more times, not attached to
  the word before it (ははは, あははは, ふふふ, ドドド). Each 「ははは」 used to give two findings. A run of a particle
  (ををを, よよよ) or a run attached to a word (私ははは, 行ったたた) is still a slip.
- **Set phrases** in the lexicon `doubled-word`: などなど, あるある, ほどほどに, 代わる代わる, めでたしめでたし, またまた,
  えへへ, and 知ったかか (知ったか is not in the dictionary, so its last か looked doubled). The analyser reads these as
  particles, verbs, classical adjectives or conjunctions, so only the lexicon can say they are whole phrases.

The rule's `why` and `not_flagged` now describe what it actually skips.

### `chaff outline <file> [<after>]`: a restructure, measured (#439)

A rewrite that smooths every sentence can keep the skeleton of generated text: the same headings, lists and bold.
`outline` lists each heading, indented by depth, with its line and the length of its own text. It measures four
things: the number of headings, the average section length, the share of the text in list items, and the bold spans.
Lengths are characters for Japanese and words for English, and a section with no text of its own is left out of the
average. Given two files it shows both and how each measure moved.

- Read with lint's own document model (`doc.sections`, sentences, list spans); no new parser.
- `--compact` (one section per line) and `--json` (`before` / `after` for two files). It only measures: exit 0 once
  the files are read, 1 for no file, three files or an unreadable one.
- `chaff compare` and `chaff facts` now read a file through one shared reader (`commands/read-document.ts`). Their
  output is unchanged. It was compared before and after over every Markdown file in `examples/`, `samples/` and the
  site's guide: `facts --json`, `compare --json` on neighbouring pairs, and a file against itself.

### `chaff facts <file>`: the facts to keep, before a rewrite (#439)

Lists every fact atom `chaff compare` reads in one document as a checklist, with the line of each. The kinds are
numbers, dates, times, URLs, code, names, quotations, headings, references and footnotes. A rewrite from scratch can
then start from the inventory instead of the old text. It is compare's own extractor, not a new parser: the counts
are the ones compare holds the rewrite to.

- The first line counts every kind, zeros included; a kind that could not be read is listed with the reason.
- `--compact` (one fact per line, kind in English) and `--json` (path, language, counts, unread kinds, every fact with
  kind, key, text and line). The screen follows the document's language.
- One file per run; none or more than one is a usage error (exit 1).

### Guide: what chaff does for more kinds of document, in English

"What chaff does for each kind of document" is now a chooser: find the kind of document you have, go to its page. New
pages join the statute and report pages: tech articles, contracts and terms, business email, meeting minutes, manuals
and API docs, press releases, and papers. Each runs chaff on a short self-written sample with realistic mistakes, shows
chaff's real screen, says what every finding means and how to fix it, says what chaff does not check for that kind,
and gives the genre and a starter `chaff.yaml`.

### A line holding only a link ends its own sentence (#400)

Links listed one per line without a bullet (a series index at the end of an article) were read as one long sentence,
because Markdown joins the lines of a paragraph. A line that is exactly one link now ends its item, the way a
bracketed subheading line already did, as long as the line before it ends a sentence, ends with 「：」, or is such a line
itself; a link inside a sentence wrapped across lines stays in that sentence. When such lines run to the end of the
paragraph they are read as list items, so `repeated-sentence-head`, `max-paragraph-length` and the other list-aware
rules treat them as they treat the same lines written with `- `; one link line in the middle of a paragraph stays one
of its sentences. Every rule that reads sentences takes this path.

### `latin-spacing` skips link text and version numbers, and reports a two-way document once (#395)

### `unqualified-superlative` reads 「〜のほうが」「〜との」 and quotations (#394)

- 「後者のほうが圧倒的に長い」「他社と比べて」 name what is compared, anywhere in the sentence, like より and に比べる
  already did. 「の方が」 is not added: in 「担当の方が最も詳しい」 the 方 is a person, not a comparison.
- 「SES との最大の分岐点」: 「との」 names the counterpart only right before the superlative, so 「チームとの会議で最高の成果」
  is still reported. A comparison marker with `position: before` in the `comparison-marker` lexicon works this way.
- A superlative inside 「」『』 or quotation marks ("…", “…”) is someone else's words and is not reported; one outside
  the quotation in the same sentence still is.

Superlatives limited by a clause before them (「バグを検出できる唯一のルール」) are still reported: the same shape is
also a boast (「誰もが認める最高の品質」), and is left for a decision.

### Japanese density messages say 1000 字, the unit they measure (#402)

`proper-noun-density`, `cushion-phrase-density`, `emoji-density` and `excessive-hedging` said 「1000 語あたり」 in
Japanese while dividing by the document's length, which a Japanese document measures in characters. They now say
「1000 字あたり」, as their level descriptions already did; `excessive-hedging`'s level description said 語 too and is
fixed with them. A test reads every rule's per-1000 messages and level descriptions in both languages and checks the
unit against what the rule divides by.

### `feedback` and `suppressions` say when the rule asked about did not run (#397)

`chaff feedback a.md --rule unqualified-superlative` answered "No such finding" when the rule is experimental and
`--experimental` was not given, although the finding had been on screen a moment before. It now says the rule did not
run in this check and why, and, for an experimental rule, to run again with `--experimental`. A draft made with
`--experimental` or `--genre` (or with `experimental: true` in chaff.yaml) records them under Environment ("Run with"),
so whoever reads the report can run the same check. `chaff suppressions` likewise lists the rules that stets name but
that did not run in this check, which it could not count, instead of only "No findings are silenced".

### A Japanese article full of code is read as Japanese (#399)

The document's language was guessed from all of its text, code included, so a technical article in Japanese with long
code blocks came out English: the Japanese rules did not run and the English ones read Japanese headings. The guess
now leaves out fenced code blocks, inline code, HTML tags, comments and code blocks (the text between other tags still counts), YAML
front matter, MDX imports and component lines, and URLs. Indented text is kept, because in plain text it is prose. A document that is nothing but code is still judged from all of it. `chaff`,
`chaff test`, `chaff eval` and `chaff tree` all guess the same way.

### `stet` covers the block right below it, not the next six lines (#401)

`<!-- stet: rule — reason -->` silenced the rule on the six lines after the comment, whatever they held: a finding of
the same rule in the next paragraph was silenced too, and the end of a long wrapped paragraph was not. Now it covers
the block right after the comment, as the guide and the spec describe, and as the Markdown parser reads it: a
paragraph, a heading, a whole list, a table, a code block, a quote. Inside a list item it covers the item's next
block, not the next item. A comment with text on its own line covers that line, and one inside a paragraph covers the
rest of the paragraph. In plain text a paragraph runs to the blank line. `stet-section` and `stet-file` are unchanged.

### On a Node.js older than 24, `chaff` says which version it needs instead of failing with a SyntaxError (#398)

npm runs a package whose `engines` the Node.js does not meet, with a warning at most, and the CLI then failed while
loading (`The requested module 'node:fs' does not provide an export named 'globSync'`), which does not point at the
version. `bin/chaff.js` now checks `process.versions.node` against `engines.node` in its own `package.json` before it
loads anything else, and stops with "chaff needs Node.js 24 or later. This is v18.20.8. Install the LTS from
https://nodejs.org/en" (in Japanese under a Japanese locale), exit code 1. The entry point is written so that Node.js 12
and later can parse it. This also stops Node.js 22 and 23, which `engines` already excluded.

### Findings on one line come in column order, and `--compact` keeps a space after a long `line:column` (#396)

Findings were sorted by line only, so on one line they came grouped by rule, and in rule order. Now they are sorted
by line, then column, in every output (friendly, `--compact`, SARIF, `chaff test`). In `--compact`, the
`line:column` column widens to the longest position in the document plus one space, so `1070:131` no longer runs into
`warning`; a document whose positions are all short prints exactly as before.

### New rules: notation that should agree with itself, double negatives and ら抜き言葉 (#170)

- The text of a Markdown link is not counted. It is usually the title of the page it points to, so its spacing
  belongs to the source, as inside 「」. The spacing around the link is still the writer's and still counts.
- Three or more numbers joined by dots (`1.0.0`, `手順2.1.2で`) are a version or an item number, not a quantity, and
  are not counted, like `073-489-5909`. Two (`1.5 倍`) are a decimal and still count.
- When the less common way is more than a fifth of one kind of boundary, and at least five places, the document is
  written two ways rather than slipping. It is reported once with both counts (「空ける所が 56 箇所、詰める所が 67
  箇所あります」) instead of once per place, so chaff does not call one side wrong in a near-even document.

### New rules: a document's outline (#170)

Experimental rules that read the headings of a Markdown document. Each finding in the corpus was read before the rule
was added.

- **`duplicate-heading`**: two headings with the same words under the same parent (markdownlint's MD024 with
  `siblings_only`). A changelog's "Added" and "Fixed" under each version have different parents and are fine. Case,
  full-width forms and spacing are ignored when comparing. In the corpus it finds the OpenAPI specification's second
  "Examples" under "Link Object" and a recipe page that repeats its title; the miss is an offer letter that writes each
  party's signature block under the same company name as a heading.
- **`empty-section`**: a heading followed straight away by a heading of the same or a higher level, or by the end of the
  document. A heading followed by a deeper one only splits its section, and a section holding only an HTML comment is
  empty. In the corpus it finds Wikivoyage articles with
  their 観る・買う sections left empty, an empty "Announcements" item in meeting minutes, a court page's empty 裁判要旨
  and a changelog version with no entries; the misses are two labels in the Congressional Record set at the same level
  as the heading below them, and an offer letter's "Accepted and Agreed to:" above the signature block.

Both rules skip a heading with no words (`## ---`), as the document model already does, and a setext heading that runs
over two lines or ends like a sentence: in a plain-text mail it is a paragraph above a `-----` separator, not a heading
(an e-Tax mail template collection would otherwise report its repeated footer). An ATX heading's text in the markup
now drops its closing `#` before an attribute (`## Install ## {#install}` reads "Install"), as the document model does.

### New rules: invisible characters, half-width katakana and a space before punctuation (#170)

Experimental rules for single characters a paste or an edit leaves behind. Each finding in the corpus was read before
the rule was added.

- **`invisible-character`** (ja / en): characters that do not show on screen: a zero-width space or joiner, a byte
  order mark mid-text, a soft hyphen, a direction mark or override, a control character other than a tab, a line
  break or a page break, tag characters hidden after a letter, two or more variation selectors in a row, and a
  no-break space after a Markdown marker or next to Japanese text. Code is read too, since a copied command breaks.
  A joiner inside an emoji or in a script that joins letters (Arabic, Indic), a direction mark or isolate next to
  right-to-left text, a regional flag's tags and a single variation selector are part of the writing; a direction
  override (LRO, RLO) is always reported. A run of the same kind is one
  finding, and the quote shows each character as `⟨U+200B⟩`. In the corpus every finding is a zero-width space: in
  a 年次報告, a 自治体 notice, a Federal Register URL, the GOV.UK style guide and a Wikisource letter.
- **`hankaku-kana`** (ja): half-width katakana and half-width Japanese punctuation (`ﾒｰﾙ`, `｡｢｣､･`), with the
  full-width form in the message. Code, link text and a name quoted in brackets are not counted. The one corpus
  finding, a `･` in a 就業規則, is a slip.
- **`space-before-punctuation`** (en): a single space between a word (or a closing bracket or quote after one) and
  `.`, `,`, `;`, `?` or `!` ("word .", "(word) ,"). A
  colon (a label such as "ISSN : "), dots spaced out as an ellipsis or a leader, a dot that starts the next word
  (`.NET`, `.5`), a mark after a number (a formula's `[ 1 , N ]`) and a mark after two or more spaces are not counted.
  In the corpus it finds slips in board minutes, an arXiv listing, a CFPB post and a Gutenberg play; the one miss is
  a line of a DNA diagram in a patent.

## 0.18.0 — 2026-10-01

A team can now write its own rules. `custom_rules:` adds a rule from a word list, a regular expression or a run of
parts of speech, with no code. `style: ieice`, `style: jis-z8301-2011` and `style: bunkacho` set a house style.
`options:` tunes a built-in rule, such as `katakana-long-vowel` for コンピュータ and コンピューター.

New experimental rules find a document that disagrees with itself. They catch a count that does not match its list and a
missing figure or table. They also catch a period that ends before it starts, and shares that do not add up to 100%. Others check
Markdown links, images and headings. Others check brackets, punctuation and AI-sounding text.

`chaff compare <before> <after>` checks that a rewrite kept every number, date, URL, name and quotation. The guide
gains a reference of everything chaff can find and rule pages for non-engineers. It also gains pages on adding a rule,
house styles and AI-sounding text, and a bibliography. `chaff rules` prints a table, and `rules --json` gives an AI what
it needs to write chaff.yaml. Many false reports from real documents are gone.

📦 [`chaffjs@0.18.0`](https://www.npmjs.com/package/chaffjs/v/0.18.0) ·
[`@chaffjs/lang-ja@0.17.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.17.0) ·
[`@chaffjs/lang-en@0.16.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.16.0)

### Making AI-sounding text sound human: the rewrite harness (#170)

chaff still never rewrites; the skill and a new guide page say how an AI (or a person) should, in two modes.

- **Light**: fix only the spots the AI-shape rules flag, keep meaning, numbers, conditions and constraints, at most two
  passes.
- **Bold**: rewrite section by section toward a human voice (less bold, fewer one-line paragraphs, contrast frames,
  list-only sections and em dashes; paragraphs that carry an argument), report the document-level signals from chaff
  before and after, then run `chaff compare` and restore every dropped fact.
- The guide page 「AIっぽさを直す」 / "Making AI-sounding text sound human" has per-genre advice and a worked bold
  rewrite of a self-written article, with real chaff and `chaff compare` output from both versions.

### AI-sounding Japanese technical prose, and a bench for the AI-shape rules (#170)

Each entry below was measured before it went in: on Qiita articles written before generated text was common (human),
on Qiita articles from 2025 and 2026 (mixed), and on the corpus. An entry stays only if the human articles and the
corpus rarely use it; the measurements are in the PR.

- **`ai-tell` (ja)** gains the metaphors and English calques of technical prose: 「静かに壊れる」「静かに失敗する」
  「黙って無視される／捨てられる／失敗する」「時間を溶かす」「一つずつ潰す」「地味に効く」「効いてくる」, and
  「温度感」「血の通った」. Low weights: one of them never fires the rule. Left out because people wrote them as much
  before: 「解像度を上げる」「腹落ち」「肌感」「安全側に倒す」「した瞬間、」, the essay nouns 「真理」「境地」「深淵」
  「宿命」, and the closing labels 「というわけです」「に他なりません」.
- **`announcing-opener`** (experimental): sentences that open by announcing a point (「重要なのは、」「ポイントは、」
  「正直に言うと、」「注目すべきは」, "The key point is", "Here's the thing", "Honestly,"). Counted, not divided by
  length: people write one or two in an article of any length. Only the start of a sentence counts.
- **`colon-lead-in`** (experimental, Japanese only): prose sentences that end in a colon and hand straight to a
  list (「以下の通りです：」), as a density per 1000 characters. A list item ending in a colon is not counted. Off for
  documentation, legal text, literature and speeches. English is left out: a self-written English sample with two
  such lead-ins already passed the limit the generated-style samples reached.
- `ai-generated-composite` also reads the two new rules.
- **`yarn bench:ai`**: the same content written three ways (human style, generated style, and the generated style
  rewritten) in Japanese and English, for tech, business and essay (`test/fixtures/ai-samples/paired/`). For each
  AI-shape rule it prints the hits on the generated style and the false alarms on the others and on the committed
  corpus, and compares the table with `expected.txt`. CI runs it.
- Measured and not added: the share of bullet lines, runs of short sentences, and 「（いわゆる〜）」. Human articles
  had as many of each.

### `chaff compare <before> <after>`: did a rewrite keep its facts?

The guardrail for rewriting AI-sounding text boldly: an AI rewrites, chaff shows, without a model, that no fact was lost
or invented. Both documents are read with chaff's own readers into fact atoms — numbers with their unit or currency,
dates, times, URLs and link targets, inline code and code blocks, proper nouns and `names:`, quotations (「」『』 “” ""),
headings, article and section references, footnotes — and compared as multisets, so a fact that moved is fine.

- **Dropped** (before only) and **added** (after only) facts fail the run (exit 1). A fact **written another way**
  (1,000 / 1000, ５ / 5, 2026年4月1日 / 2026/4/1, 午後3時30分 / 15:30, a reworded heading) is information.
- Each fact shows its line in each file. The closing line counts every kind before and after, zeros included, and a
  kind that could not be read (no structure reader, no part-of-speech tagger, plain text) is listed with the reason.
- `--compact` (one line per fact), `--json` (for an AI to act on), `--allow-dropped <kind>` / `--allow-added <kind>`
  for intended cuts. The screen follows the first document's language.
- A word the tagger reads as a name in one document and not the other is not a dropped name when the other document
  spells it as often; a capitalised word the same document also writes in lower case is not a name.
- `maskSpans` and `quotedSpans` no longer rebuild an array per span or per character, so a document with tens of
  thousands of masked spans or quotation marks is read in linear time (same output; checked against the old code on
  generated inputs).

### Fixes from a real article: numbering-gap, no-mixed-desumasu, heading-echo (#390, #391, #392)

- **numbering-gap no longer misses a heading whose number is closed by a dot** (#390). `### 5. ページ自身の通信から分かること`
  was read as the amount 「5 ページ」, so the section dropped out of the sequence and chaff reported 「4 の次が 6」 as an
  error. A number closed by a dot (`5.`, `4.2.`) is a label; an amount is not written that way. `1.5 万人` is still an
  amount.
- **no-mixed-desumasu no longer points at a sentence in the document's register inside a list** (#391). A list and a
  run of numbered paragraphs are still compared within themselves, but when the list's minority is the whole document's
  majority (a です/ます sentence among plain bullets in a です/ます article), the rule stays silent. Following its advice
  would have moved the sentence to the document's minority. The count now names the group it was counted in:
  「本文の中で N 文」 / 「この箇条書きの中で N 文」 ("N in the body text" / "N in this list").
- **heading-echo measures a heading without its number label** (#392). 「例 3：」, `Step 3:`, `1.`, 「第2章」,
  `Chapter 2:` are never repeated by the text below, so counting them made short headings miss. Numbers are read the way
  the structure tree reads them; label words come from the lexicon `numbered-label` (`position: before`), which gains
  例・手順・ステップ・Step in Japanese and a new English list (Step, Example, Case, …). latin-spacing already treats a
  number after these words as a name (like 問3), so 「手順1」 is no longer a spacing vote.

### Docs: a bibliography of the papers and standards behind the rules

The site's guide has a new page, 「参考文献」 / "Bibliography", linked from the rule reference. It covers readability
research in Japanese and English, plain-language guidance and Japanese style standards (公用文作成の考え方, 外来語の表記,
JIS Z 8301, the JTF style guide). It also covers essay scoring, grammar correction, studies of generated text, and
requirements quality. Each entry was checked against its original record. It says what the work found, and which rules
it supports or that it is background only. No rule changed.

### New rules: brackets and punctuation marks (#170)

Experimental rules for marks left over from an edit. Each finding in the corpus was read before the rule was added.

- **`unbalanced-bracket`**: a bracket or quotation mark with no partner within its section: `（` never closed, `」`
  never opened, `（` closed by `)`. Brackets pair across paragraphs (a stanza, a long quotation), a quotation carried
  into a paragraph that opens with the same mark is a continuation, and a short label such as `1)`, `a)` or `事例）`
  is not a closing bracket. A URL mask no longer hides the `）` a reader sees after `（https://…`. In the corpus it
  finds real slips in 白書, 通知 and handbooks (`（FAO)`, `(※1）`, `“Yellowstone.` never closed); the misses are per-line
  quotation marks in verse and a `事例5）` label inside a real `（`.
- **`doubled-punctuation`**: two punctuation marks side by side (`。。`, `、。`, `,,`, `i.e.,,`). Three or more of
  one mark are drawn out on purpose; `e.g.,`, `etc.;`, `、.NET`, `1..10` and `../` are not slips; `!!` and colons
  are not checked. Every corpus finding is a slip.
- **`kutoten-consistency`** (ja): a document that writes its commas both `、` and `，`, or its periods both `。` and
  `．`, reported on the minority, like `latin-spacing`. Marks inside numbers (`１，０００`), after a list number or a
  Latin letter (`１．`, `Ｑ．`), inside `「」`, and in a note or citation line (a note number, or a URL) are not
  counted: 白書 notes cite with `，` by convention.

### `custom_rules:` — a team's own rules, without code (#170)

A team can now write its own deterministic rules in chaff.yaml. Each one works like a built-in rule: findings,
`explain` (with its example), `rules --json`, `stet`, `relax`, the baseline and SARIF.

- **`type: words`** takes a list of words, or `avoid: use` pairs (`下さい: ください`).
- **`type: pattern`** takes a regular expression (`TBD|未定`), with `ignore_case` if needed.
- **`type: tokens`** takes a run of token conditions on part of speech, base form or surface. For example,
  `[{pos: 名詞}, {surface: を}, {base: 行う}]` finds 「調査を行いました」. It works in Japanese and English, and
  parts of speech are UD tags or everyday names (名詞, verb).
- Every rule needs `name`, `why`, `how_to_fix` and an `example` with `before` and `after`, in ja and/or en.
  `level` is `error`, `warning` or `info`.
- A rule that cannot run stops the run and says why. Causes include a bad regex, a missing field, an id that is
  already one of chaff's, and an unknown part of speech.
- Regular expressions are checked before they run. A pattern longer than 500 characters is refused, and so is a
  backreference, a pattern that matches the empty string, a repeat around a group that already repeats or
  alternates (`(a+)+`, though plain words with different first letters such as `(cat|dog)+` pass), and more than
  three repeats of varying count (`a*a*a*a*b`). A pattern that still runs longer than a second on one document is
  stopped, and the rule is listed as not run, with the reason.
- `type: module` (a small Node function) is reserved and refused for now.

### Four experimental rules that catch a document disagreeing with itself (#170)

Each compares two things the document itself says, so the result needs no judgement. All four are experimental; the
legal presets (`legal/contract`, `legal/statute`) turn on the two that read references and dates, and `literature`
turns all four off.

- **`announced-count-mismatch`**: "the following three items" / 「以下の3点」 with a list right below that has another
  number of items. Only the last sentence before the list is read, and only when it points ahead (「以下の」「次の」,
  "following") or ends with a colon. An estimate (約3点, at least three), a rank (3つ目, the first three), a number to
  pick (以下から1つ選ぶ, choose two) or a sentence with two numbers is not compared. Counters, number words and these
  exceptions are lexicons (`count-anchor`, `count-number`, `count-counter`, `count-hedge`).
- **`dangling-figure-reference`**: 「図3」「表2」「別表第二」 / "Figure 3", "Table 2", "Appendix B" referred to in the text
  but labelled nowhere. A label is the number at the start of a line followed by a caption's break (a colon, a bracket,
  a space and a title, or the end of the line), or in a heading; a prose sentence that starts with 「図3の例では」 is a
  reference, not a label. A kind the document never labels is not checked (its figures may be in another file),
  nor is a figure named as a link's text.
- **`date-range-reversed`**: 「2026年4月1日〜2026年3月31日」 / "5 April 2026 – 2 April 2026", a period that ends before it
  starts. Two dates joined by a range mark, or by から … まで, through, until. "from … to" is not a period (it may move a
  date), and a period without a year may cross into the next one.
- **`percent-sum-mismatch`**: the shares of a breakdown (構成比, 内訳, breakdown, market share) that do not add up to 100%,
  allowing half the last digit per item. Only a column headed with such a word, or a list or table right below one, is
  added; a multiple-answer count, signed changes and a table with a total row are not.

On the corpus (`yarn corpus`) the four report one finding, a true one: a Kubernetes enhancement proposal that says
"This allows 2 things:" and lists one. `yarn bench` plants each of them in both languages.

### New rules: headings, images, links and URLs in Markdown (#170)

Experimental rules that read the markup rather than the prose. They run on Markdown only and say so on a `.txt`
("the document is not Markdown"), except `url-run-on`, which also reads plain text. Each finding in the corpus was
read before the rule was added.

- **`heading-level-skip`**: a heading two or more levels deeper than the one before it (`##` then `####`). The first
  heading may start at any level, and after a skip the deeper level is the new baseline (markdownlint's MD001). In the
  corpus every finding is a real skip, mostly pages that pick a level for its size (a changelog with `####` under each
  `##`); good documents do this often enough that the rule stays experimental.
- **`image-alt-text`**: an image with no alt text (`![](chart.png)`), or an HTML `<img>` with no `alt` attribute.
  `alt=""` marks decoration and is left alone (markdownlint's MD045). The corpus converters drop images, so it has
  not fired there yet.
- **`broken-link`**: a link with an empty destination (`[report]()`), a `#…` link to a heading or id the page does
  not have, and a reference-style link with no definition (`[report][1]` with no `[1]:` line). Heading names are
  compared on letters and digits only, since renderers build anchors differently; `[1][2]` citation numbers and
  `A[i][j]` subscripts are not references (markdownlint's MD042, MD051 and MD052). In the corpus it finds F Prime's
  `#bufferGetCallee` links to numbered headings (`3.6.1 bufferGetCallee`), which have other anchors; it also reports
  a 厚労省 page's `[Excel:28KB][PDF:47KB]`, which the writer meant as plain text.
- **`url-run-on`**: a URL written as plain text followed straight away by a character outside ASCII
  (`https://example.jp/をご覧ください`, `（https://example.jp/）`). GitHub's automatic links and many mail clients take
  everything up to the next space as the URL. Link syntax, `<…>` and code are not read, nor is an invisible character
  such as a zero-width space. Also runs on `.txt`. In the corpus it finds press releases that write `（https://…）`.

### House styles: `style: ieice` and friends (#170)

A well-known style guide can now be picked by name in chaff.yaml. The style sets rule levels and options, and cites
its source. chaff ships three styles, each setting `katakana-long-vowel`:

- **`ieice`** drops the final ー on words of three morae or more. The source is IEICE's submission guide for papers
  in Japanese, 2.4 (b); its terms follow 学術用語集 電気工学編. Its full-width 「．」「，」 rule (2.4 (d)) is noted in
  the file but not set, since chaff has no punctuation rule yet.
- **`jis-z8301-2011`** is the same rule, from JIS Z 8301:2011 Table G.3. The 2019 edition dropped it.
- **`bunkacho`** keeps the ー, following 外来語の表記 (1991), notes part 2, III 3, note 3.

chaff.yaml's own `rules:` and `options:` win over the style, which wins over the genre's preset. `explain` and
`rules --json` say `style: ieice` for a setting the style decided, and `rules --json` also gives the style's name,
summary and source. An unknown style stops the run and lists the styles.

### New rule `katakana-long-vowel`, and options on rules (#170)

A team or a publisher often decides how a katakana loanword ends: IEICE papers and JIS Z 8301 up to its 2011 edition
drop the final ー on words of three morae or more (コンピュータ), the Agency for Cultural Affairs and JIS Z 8301:2019 keep it
(コンピューター). The new experimental rule `katakana-long-vowel` (Japanese, needs the part-of-speech reading) checks it.

- **With no setting it takes no side.** It reports a word written both ways in one document (サーバー and サーバ), at
  the form used less. Different words are not compared.
- **`options:` in chaff.yaml** sets what the four levels cannot say. `katakana-long-vowel` takes `ending`
  (`consistent`, `drop` or `keep`), `min_morae` (default 3) and `except` (words left alone).
- Morae are counted with the final ー (カー is two, コンピューター six); a small ャュョァィゥェォ joins the kana before it.
  Words come from the morphological reading, so ユーザー inside ユーザーインターフェース is its own word. Proper nouns
  the dictionary knows and the team's `names:` keep their spelling.
- `keep` reports a word without a final ー only when the dictionary knows it with one (メモリ → メモリー) or the
  document writes it with one elsewhere. lang-ja marks such tokens `LongVowelEnding=Dropped`.
- An option that does not apply (an unknown rule or option, a value that does not fit) is said on stderr on every run.
  `chaff explain` shows each option's value and where it came from; `chaff rules --json` carries `options`.

### Rules for the documented shapes of generated text, and more words for `ai-tell` (#170)

Four new experimental rules check the marks of AI-sounding writing that style guides, Wikipedia's "Signs of AI
writing" and studies of LLM vocabulary list, in Japanese and English. Each word they look for is in the language
package's lexicon.

- **`contrast-framing`**: the density of contrast frames: 「単なる X ではなく Y」「X だけでなく」, "not just X, but Y",
  and a denial answered by a turn ("It's not a perk. It's a necessity."). One is ordinary, so a single one never counts.
- **`stock-transition`**: the density of sentences that open with a stock transition (「さらに」「加えて」「このように」,
  "Moreover", "Additionally", "In addition,"). Words that carry the argument (また, However, Therefore) are not counted.
- **`assistant-residue`**: what a chat reply leaves in a document. A knowledge-cutoff line or an AI disclaimer
  (「私の知識は」, "As of my last knowledge update") counts on its own; a courtesy people also write
  (「お役に立てれば幸いです」, "I hope this helps") counts only when two come together.
- **`unfilled-placeholder`**: a template blank left unfilled (「【会社名】」, "[Your Name]", "[Insert Date]"). A
  Markdown link, a label its value follows (【氏名】山田), and an example 「○○」 are not blanks.

`ai-generated-composite` also counts `contrast-framing`, `stock-transition` and `assistant-residue`. The genres that
turn `ai-tell` off also turn off the two density rules (and academic papers `stock-transition`, speeches both);
transcripts turn off `assistant-residue`.

`ai-tell` gains the words the sources agree on (showcasing, underscores, pivotal, meticulous, "evolving landscape",
"stands as", 「探っていきましょう」「一翼を担う」「未来をより豊かに」 and others). `closing-cliche` gains
「いかがでしたでしょうか」 and 「お役に立てれば幸いです」. Words the sources name but human documents in the corpus use
just as often (さまざまな, において, を実現, crucial, robust) are left out.

In the corpus, the new rules report only the blanks of a published letter template (ACAS). AI-written samples in
both languages (`test/fixtures/ai-samples/`, labelled as written by an AI) fire them; `yarn bench` plants a
knowledge-cutoff line and a blank for the two rules that one edit can trigger.

### `oxford-comma-consistency` reads a sentence once, however many "and"s it has (#170)

For each "and" or "or", the check split the clause into items again from its start and read each item token by
token, so a sentence of many "and"s took time in proportion to the square of its length, and a long one took minutes.
It now reads the sentence once: the items are kept as it moves from one "and" to the next, and each question about an
item is answered from counts made in that one reading. The same goes for finding a cited title around each "and". The
output is unchanged.

### `oxford-comma-consistency` judges a sentence that contains "constructor" or "toString" (#170)

The parenthesis count looked each word up as an object property, so a word that names a member every object has
(`constructor`, `toString`, `valueOf`, `hasOwnProperty`, `isPrototypeOf`) broke the count for the rest of the
sentence, and a list after it was never judged. Such a sentence is now judged like any other. The corpus wikitext
converter had the same lookup for template names, and `{{constructor}}` is now dropped like any unknown template.

### A guide page on adding a rule, and the skill writes chaff.yaml from a style note (#170)

- **Adding a rule: for AI and engineers** (`/guide/adding-rules/`) lays out the ways from easiest to most
  powerful, with a worked example that turns "polite endings, sentences of at most 80 characters" into
  `chaff.yaml` through `chaff rules --json`, and what a new built-in rule needs (rule file, detector, tests, a
  planted mistake, the corpus check).
- **The Claude Code skill** reads `rules --json` to turn a team's style note into `chaff.yaml`, says what no rule
  covers, and tests a team rule with `explain` and a sample before committing it.

### `chaff rules` prints a table, and `rules --json` carries what an AI needs to write settings (#170)

- **`chaff rules`** (without `--json`) lists every rule by group, each with the level it runs at now, whether it
  runs by default, is experimental, needs a list in `chaff.yaml` or runs with `chaff test`, and one line on what it
  finds. A rule for another language shows as off.
- **`chaff rules --json` is schema 2.** Each rule adds `group`, `summary`, `example`, `not_flagged`,
  `level_meaning`, `languages`, `requires`, `genres` (how it stands in every genre: on and at which level,
  experimental, turned off, or not suited) and `options`. The top level adds `groups`, the steps from a team's
  style note to `chaff.yaml`, and `style_presets`, `custom_rule_types` and `rule_options`, marked as coming with the
  local-rules release. Every field of schema 1 is kept.

### Each rule's page reads for someone who is not an engineer (#170)

A rule's page on the site now says what the rule finds, why it matters, a before and after with what chaff printed
for each, what it does not flag, its levels in words ("up to 25 words in a sentence"), which genres run it, turn it
off or are not suited to it, and how to silence one spot or change it for the team. The rule list is grouped the
same way as the reference.

- **Two more rule fields:** `not_flagged` (ja and en) and `level_meaning` (with `{limit}` for the number; not needed
  for a rule whose levels set a severity). The rule-file test requires them. A rule whose levels are severities shows
  them as error, warning and info.

### The guide lists everything chaff can find, with an example and chaff's real output (#170)

A new guide page, **Reference: what chaff can find** (`/guide/reference/`), lists every rule in groups a reader
recognises (readability, wording, slips, consistency, structure, facts, signs of generated text, the team's words).
Each row says in one line what the rule finds, shows a text it flags and what chaff printed for it, and says whether
the rule runs by default, is experimental, needs a list in `chaff.yaml`, or runs with `chaff test`.

- **Rule files carry the plain-language part.** New optional fields: `group`, `summary` (ja and en) and `example`
  (per language: `before`, `after`, and the `config` or `pad` the example needs). Every shipped rule has them.
- **The output cannot drift from chaff.** The site runs the command line on every example before it builds
  (`yarn examples`), and a test checks that each `before` is reported by its rule and each `after` is not. A rule
  file without the fields fails the test.

### `undefined-acronym`: a figure neither uses nor explains an acronym (#170)

Since plain-text figures are masked, RFC 9293 reports LISTEN. That is the intended behaviour, now pinned by tests. An
acronym that appears only in a figure is not reported, and one that a figure shows before the prose uses it is
reported at its first use in prose unless the prose expands it. LISTEN had been silent only because a cell of the
message-sequence figure, "LISTEN (??)", read as LISTEN with its expansion in brackets. The prose that describes LISTEN
("LISTEN - represents waiting for a connection request …") says what the state means but does not expand it. Its
siblings SYN-SENT and LAST-ACK, described in the same list, were already reported.

### Email: a list archive's attachment stub is not prose (#170)

Mailman leaves a note where it removed an attachment: "An HTML attachment was scrubbed..." and a `URL: <…>` line, or
the note with `Name`, `Type`, `Size`, `Desc` and `URL` fields. The note was read as the writer's sentence, so each one
was an agentless passive, and together they were a repeated phrase. A block right after a separator line is now furniture
when its first line ends as a new `email-attachment-note` lexicon says ("was scrubbed...", 「を保管しました...」),
every other line is a `Field: value` line, the last one a URL alone, and it is six lines at most. The same words in
the writer's own paragraph, away from a separator or with a sentence among the fields, are still prose.

### `title-case-consistency`: "vs", "v." and "via" stay lowercase in Title Case (#170)

"Development Environment vs MulmoChat" was counted as a sentence-case heading, because "vs" was read as a word that
Title Case capitalises. Chicago, APA, AP and MLA all keep "vs.", "v." and "via" lowercase in a title, so they now join
the other small words that the check skips. A heading whose other words are lowercase ("Switch via environment
variable") is still sentence case.

### `relax` on a rule with nothing to count lowers the severity instead of doing nothing (#170)

`numbering-gap`, `dangling-reference`, `date-weekday-mismatch`, `total-mismatch`, `duplicate-definition`, `date-order`,
`doubled-word` and `agreement-slip` have no limit to count to: their levels were all `1`, so `npx chaffjs relax
numbering-gap` wrote `relaxed` to chaff.yaml and the error was reported exactly as before. Their levels are now
severities, as the L4 rules' already were: `relaxed` keeps the finding and marks it a step lower (an error becomes a
warning, a warning a note), and `strict` raises a warning rule to an error. An error rule has no `strict`, so `chaff
strict` refuses it as it does for any level a rule does not have. At the default level every finding is marked as before.

`relax` and `strict` say what the new level does ("its findings still show, as a warning instead of an error").
`explain` lists the severity at each level instead of a number, and `rules --json` gives each rule `level_sets`
(`limit` or `severity`), with severities in `levels` and `now` for these rules. A number written for one of them in
chaff.yaml is reported, since it only runs the rule at `normal`, and `chaff eval` no longer sweeps limits that none of
them read. The rule loader refuses a severity that is not the one at `normal`, levels (with `by_genre`) that mix
severities and numbers, and `by_genre` on a rule whose levels are severities.

### Long runs, long sentences and long lines of references take time in proportion to their length (#170)

Several checks read a whole run, sentence or line again for each character, finding or reference in it, so their
time grew with the square of the length. Each now reads it once. The output is unchanged.

- **`latin-spacing`** asks whether a number is an ordinal (第3条) or a code (073-489-5909) only where Japanese touches
  Latin letters or digits, not at every digit of the run.
- **`chaff baseline` and the baseline file.** The fingerprint of a finding is computed once per sentence and rule.
  A run without `baseline` computes none unless `.chaff-baseline.json` exists.
- **The default output** tidies each quoted sentence once, not once per finding in it.
- **`doubled-word`** finds the first word of a sentence once per sentence.
- **English:** the tagger's words are placed in the sentence, and `oxford-comma-consistency` counts parentheses and
  splits a list into its items, in one pass. The `be` before a past participle is looked for backwards from the
  participle, without copying the sentence before it.
- **Statutes** (`legal/statute`): a bare 第一項 looks up the aside depth and the reference it continues from an index
  built once per line, instead of reading the line from its start for each reference.

### Corpus: the wikitext converter keeps each `:` reply a paragraph of its own (#170)

On a talk page every reply is a line indented with `:` or `::`, and the page shows each as a block of its own. The
corpus converter wrote them as consecutive lines, so a whole thread became one paragraph (ja.wikipedia's 井戸端 thread
was one paragraph of many sentences). A line that starts with `:` or `;` alone is now a paragraph of its own; a `*:` or
`#:` line still continues its list item. Link templates keep the text the page shows: `{{google|…}}` its search words,
`{{tl|…}}` and `{{tlx|…}}` the template's name in braces.

This changes stored text: the committed 最高裁 平成18年9月14日 judgment is converted again (its numbered `:`
paragraphs and the judges' names are now separate paragraphs; no finding moved). The ノート:おでん page's run-on
paragraph splits into its replies, and the long ones are still reported. The 井戸端 thread loses `max-paragraph-length`
and gains a real `stray-space`: the writer's space after the search term, which the dropped template had hidden.

### `doubled-word`: "at site A the connection" is a name, not a doubled article (#170)

A single capital letter in the middle of a sentence names something ("at site A the connection", "Peer A our copy"),
since an article is not capitalised there, so it is not an article doubled with the next one. "A the" at the start of a
sentence, "A a", and a capitalised word of two letters or more ("review An the draft") are still reported. RFC 9293
loses its "A the".

### Plain text: a figure drawn with lines is not prose (#170)

RFC 9293's state diagrams and message sequences were read as prose: "CLOSED CLOSED" and "LISTEN LISTEN" were doubled
words, and the state diagram was one very long sentence. Where a figure was indented four spaces or more it was already
an indented code block; rows at the body's own indent (numbered rows such as "1.  CLOSED … CLOSED", box edges at the
body's margin) were not. A figure is now found by its shape, in `.txt` and in Markdown:

- **Rows.** A line drawn with lines (a run such as `-->`, `+---+`, `<==` or box-drawing characters, or a line at least
  half made of `+ - | / \ < > ^ = v`), or a line whose words are set in columns (three or more spaces between them). A
  line with sentence punctuation ("reply. It", "link, then", 。 or 、) is never a row, nor is one whose last column
  ends a sentence ("Sends requests.", "Uses TCP."). A note closed by a parenthesis ("(return to LISTEN!)") or an
  ellipsis does not end a sentence.
- **A figure** is two or more rows with at most one blank line between them, at least one of them drawn with lines. A
  short note between rows ("(Close)", "(2 MSL)") belongs to it; a line of more than four words does not, so a wrapped
  sentence between two figures stays prose.
- **Not a line:** a rule of one repeated character (`-----`, `=====`), so a title between two rules and a table of words
  with a dashed underline stay prose; a `---` dash between words; a list marker ("- EU", "- /").
- **Markdown:** only outside code, tables, HTML and headings. A block indented four spaces or more was already code and
  still is.
- A figure is masked like a code block, keeping offsets, and the structure rules do not read inside it.

In the corpus, RFC 9293 loses the `doubled-word` findings inside its figures and the sentence made of the state
diagram. `undefined-acronym` no longer counts the state names seen only in figures (RCVD, ESTAB, DATA) and now reports
LISTEN, which text inside a figure had counted as explained. RFC 3693 loses the long sentences made of figure rows, and
the ASF board minutes those made of `+----+` tables.

### `numbering-gap`: table cells and quoted section numbers are not the document's numbering (#170)

- **Tables.** A Markdown table's rows, with or without leading pipes, no longer open numbered sections: a
  revision-history column ("3.1.0 | 3.0.3 | … | 1.0") is data. Amounts and dates in the cells are still read.
- **A code's title number.** A heading that starts with a title number and the name of a code (`## 40 CFR § 163.25 …`,
  `## 12 U.S.C. § 5481 …`) is not section 40 of this document. The names come from lang-en's `document-kind`
  lexicon; "## 40 Forest" is still section 40.
- **A section that holds its own number again.** A style guide that shows a regulation before and after rewriting it
  puts "§ 163.25" as a heading and "§ 163.25" again inside it. A section never holds itself, so such a section is left
  out of its sequence. It stays in the tree, and a heading out of order without such a repeat is still reported.
- Numbers inside a blockquote or code were already not read; tests now pin this.
- **`dangling-reference`: the line before.** A reference also reads the last few words of the line before it, cut at a
  space, so "… in RFC 7657\n(Sections 5.1 and 6)" points into RFC 7657. Only the end, so a reference earlier on the line
  before does not lend its document to this line. It does not reach across a blank line, a heading or a table row, or
  into a numbered line. The break is always joined with a space, also between Japanese characters, so an addressee on
  the line before ("…担当課") never becomes part of a statute's name at the start of the line
  ("構造改革特別区域法第12条"). A Japanese statute named at the end of the line before is therefore not read.

In the corpus, `openapi-spec-3-1-0` and `plainlanguage-use-tables` lose their `numbering-gap` findings, and
`rfc9293-tcp` loses the `dangling-reference` on RFC 7657. Still reported there: "§ 163.25(e)" in plainlanguage.gov (a reference inside
the quoted regulation), and in RFC 9293 "Section 3.2.1.3" inside a block quoted from RFC 1122 with `|`.

### Template and MDX syntax is not prose; code words in headings are neutral (#170)

Documentation written in Markdown carries syntax for the site generator, which chaff read as prose (corpus round 13:
GitHub Docs with Liquid, a Docusaurus page in MDX). It is now blanked the way a code span is, keeping every offset:

- **Liquid and Jinja** tags, outputs and comments (`{% ifversion %}`, `{% data variables.product.github %}`,
  `{{ page.title }}`, `{# … #}`), and **Hugo shortcodes** (`{{< note >}}`, `{{% alert %}}`). An inline variable
  usually stands for a product name, but it is blanked rather than replaced with a stand-in noun: a stand-in would
  show in the quoted sentence, and the rules that look between two words read the source there, so a blank changes
  no finding a name would not. The text a tag guards stays prose. A `{{` in code opens nothing, and no tag runs past
  a blank line.
- **MDX**: `import … from '…'` and `export` in JavaScript's shapes at the top level ("export default reports from
  the dashboard." stays a sentence), comments in braces, and lines of JSX tags (`<Tabs>`, `<TabItem value="a">`,
  attributes with quoted `>` or nested expressions). A line of JSX tags is read as a block of its own, as MDX reads
  it, so the text after it is a paragraph; before, it was the start of an HTML block that hid that text, or, for a
  tag CommonMark does not accept, prose itself. A line of lower-case HTML stays opaque. MDX syntax is read in `.md`
  files too, since Docusaurus reads them as MDX.
- **GitHub alerts** (`> [!NOTE]`) are the writer's own text, not a quote: the body is prose, and only the marker
  line and the `>` of each line are not. A plain quote, and any quote inside a quote (even one opening with
  `[!TIP]`), are still not prose.
- **Admonitions** (`:::note Title` … `:::`) were already read with only their marker lines blanked; an indented one
  (in a list item) now is too. The title stays with its marker: it is a label, as a heading is.
- A heading's text leaves the syntax out (`## Usage with Prettier {/* #usage */}` is "Usage with Prettier"), and a
  heading of nothing but a tag still starts a section.

`title-case-consistency` no longer counts code words as evidence of either style: a code span, a flag (`--force`), a
file or domain name (`config.yaml`, `Research.gov`) and an identifier (`useEffect`) are written the same way in Title
Case and in sentence case.

The HTML converter drops a heading with no text in it (an empty `<h2>`); the two committed documents that had one
are converted again.

### Email: headers, separators, signatures and quoted replies are not the writer's prose (#170)

A plain-text or Markdown email was read as one long piece of prose. Found by shape, in any genre:

- **Header.** A block of `Field: value` lines that names known fields (`From:`, `Subject:`, `Message-ID:`, 件名 /
  差出人 / 宛先 …) is a header: at the top of a message, or after a separator line, one known field is enough;
  elsewhere two. An archive's envelope line (`From x  Mon Mar 14 …`) and folded lines belong to it. The fields the
  writer types (Subject, To, Cc, 件名, 宛先) keep their value as a line of its own, so a typo in the subject is still
  found; the other fields (addresses, dates, message ids) are not prose. The field names are in the new lexicons
  `email-header-field` and `email-written-field` of both language packages.
- **Separator lines** (`-----Original Message-----`, a row of underscores, `---------- Forwarded message ----------`)
  and **signatures** (the `-- ` line and at most four lines after it) are not prose. Paragraphs are cut around all of
  these, so a header no longer runs into the greeting as one sentence.
- **Quoted reply.** An attribution line (ending in "wrote:", 「書きました:」, or a sender's address and a colon; the new
  lexicon `email-attribution`) followed by `>` lines is someone else's words. Quoted text was already outside the prose
  rules as a blockquote; now the attribution line is not prose either, a heading inside the quote is not a section of
  this document, and the structure rules (`duplicate-definition`, `numbering-gap`, `dangling-reference`) do not read
  the quote. A blockquote the writer introduces without an attribution is treated as before.
- **`preamble-length` needs a heading.** On a document with no heading below its title it did nothing and said
  nothing; it is now listed as not run, "the document has no headings below its title"
  (「表題より下の見出しが無いため」). A rule declares this with `requires: [headings]`.

In the corpus, the mailing-list archive loses the findings on its headers, signatures, the definition repeated inside
a quoted reply, and the sentences that ran a header into the next line. With the headers no longer counted as words,
it gains `adverb-overuse`. Its `preamble-length` stays: its only heading is inside release notes the writer quoted
with `>` without an attribution.

### `oxford-comma-consistency`: a cited title does not vote (#170)

A title's commas belong to whoever named it, not to the writer, yet "Journal of Money, Credit and Banking" in a
Federal Reserve speech's notes was judged as a list without an Oxford comma and reported against the notes' author
lists. A list no longer votes when its "and" / "or" sits in a Title Case run (capitalised words, with "of", "and", "a"
and the like, hyphens and a subtitle's colon between them) that holds a phrase of two or more words and is either
wrapped in quotation marks or emphasis (`“Hurricanes, Their Nature and History”`, `_The Update, The Vent, and The
Disaster_`) or follows a quoted article title and its comma and ends at a comma or the end of the sentence (`"Three
Lessons…," Journal of Money, Credit and Banking, vol. 32`). Lists of names in running text ("Login.gov, TTS
Engineering and USAi"), author lists, a list followed by its verb after a quote (`In “The Review,” Smith, Jones and
Brown argued`), a quoted list of one-word names (`‘Paris, Rome and Madrid’`), and quoted lists of lowercase words
still vote. A quoted list of multi-word names (`‘New York, Los Angeles and San Diego’`) cannot be told from a title by
its shape, and no longer votes. Which style is right is still not decided.

### `undefined-acronym`: an expansion written in a heading counts (#170)

Headings never become sentences, so an acronym spelled out only in a heading ("##### Maximum Envelope of Water (MEOW)
runs", then "the MEOW for the cell" in the body) was reported as unexplained. Each heading is now searched with the
same expansion forms as the body: brackets after a name, a name in brackets after the acronym, a square-bracketed
acronym whose capitalised initials match, and the rest. Because headings also carry bracketed labels ("Your Own AI
(LLM)", "(Beta)"), a heading counts only when the acronym's letters can be picked, in order, from its other words (the
check glossary headwords already use), so a Japanese name in a heading cannot be confirmed. A heading that only uses
the acronym ("## MEOW runs") still explains nothing. In the corpus, MEOW and MOM (NOAA AOML hurricane FAQ), HMRC
(GOV.UK CDDO roadmap) and ESL, EHC and EEA (GOV.UK style guide A to Z) are no longer reported.

### `title-case-consistency`: a curly apostrophe inside a word is part of the word (#170)

The heading reader took `'` inside a word but not `’`, so "Monetary Policy and the Fed’s Framework Review" read as
the word "Fed" followed by a lowercase word "s", and the Title Case heading was counted as sentence case. The heading is
now read with the same apostrophe fold as `contraction-consistency` and the English tagger: `’` between a letter or
digit and a letter, and every `ʼ`, reads as `'`. A closing quote (`‘Board’ Reviews`) is still outside the word.

### A run of digits, words or parentheses as long as the text no longer crashes chaff (#170)

A number tens of thousands of digits long, a town name split into thousands of one-character pieces, a superlative
followed by thousands of nouns, or parentheses nested thousands deep in a statute stopped chaff with "Maximum call
stack size exceeded". The functions that read along such a run now keep a cursor, and nested parentheses are removed in
one reading instead of once per level. The output of every other document is unchanged.

`chaff tree --format json` on a tree too deep to write as indented JSON (only a third-party language package nests
that deep) now says so and names the depth instead of crashing; `--format sexp` may still write it.

### English inside a Japanese document is split as in an English one, and no sentence ends inside nested brackets (#170)

- **English runs in a Japanese document get the English adapter's sentence ends.** `FIG. 1 illustrates…` and
  `Vol. XLIII` no longer end a sentence at the label's full stop. `He said "done." Then…` ends after the closing
  quote. `“Is it done?” Nobody knew.` keeps the `”` on the first sentence. An English paragraph is now split the same
  way by both adapters. The Japanese adapter holds copies of the English functions, since adapters do not depend on
  each other, and a test compares the copies with the originals.
- **A 。 inside brackets or double quotes no longer ends a Japanese sentence when the brackets nest.** A statute's
  「（…（…）をいう。以下同じ。）に記載され…」 was cut inside the outer parentheses, so a sentence began with 「）」.
  `“終わった？”誰も知らない。` is one sentence, as `「終わった？」誰も知らない。` already was. Only a bracket closed later on
  the same line counts, so `1）`, an unclosed `（` and a ditto `“` join nothing. A closing bracket left at the start of a
  sentence goes back to the sentence it closes. A line that ends in a lone `\r` is a line break too.
- **A note in parentheses is read for its own ending.** Once such a note stayed one sentence,
  「（この際、…亜塩素酸水（…（含量…以上））を入れることが望ましい。）」 was read as ending in its last inner bracket,
  and `no-mixed-desumasu` lost a real finding. A bracket at the end of a sentence is now left out only when it is
  closed and follows the predicate. A note that is the whole sentence, or that ends with 「。）」 after a finished
  sentence, is read inside. Several asides in a row (「（※3）（ただし…を除く。）」) are all left out.

### Corpus round 13; `dangling-reference` and sections of numbered documents (#170)

Documents of kinds the corpus had not seen: GitHub-flavoured Markdown with alerts and Liquid tags, an MDX page,
a specification made of tables (OpenAPI 3.1.0), release notes, a changelog, a plain-language guideline from
plainlanguage.gov, Japanese technical documents from GitHub (Vue.js docs, JavaScript Primer, a textlint preset's README),
a town's open-data page, RFC 9293 in plain text, a mailing-list archive with quoted replies, an English Wikipedia
article and a Japanese Wikipedia village-pump thread.

`dangling-reference` reported RFC 9293's references into other documents as missing sections:

- **A numbered citation tag.** "Section 4.2.2.17 of [19]" and "See [23], Section 2.17" point into the document listed
  as [19] or [23]. A bracketed number is also how a form leaves a blank, so, as with a hyphenated tag
  ("[HTTP-CACHING]"), it names another document only where this document lists it (a line that starts with the tag,
  then the entry after two spaces, or nothing). "[2024]" is not read as a tag.
- **A numbered document named before the reference.** "RFC 1122, Section 3.3.4.2" and "RFC 7657 (Sections 5.1, 5.3,
  and 6)". The lang-en lexicon `document-kind` now lists RFC, BCP and STD with `position: before`: the name stands
  before its own number, where a code (CFR) takes a title number before it.

### `yarn bench` plants a polite sentence only where chaff can see it clash (#170)

Since 「〜こと。」 and 「〜もの。」 endings became neutral, the requirements sample, written entirely in 「〜こと。」, had no
plain sentence left for the planted polite one to clash with, and the bench recorded a miss. The `polite-in-plain`
plant now measures the edited document with chaff's own reading of sentence endings, among the sentences the planted
one is compared with (its list, its numbered run, or the body), and plants only where plain sentences remain and are
not outnumbered. The requirements sample is left out rather than reported as a miss; the sample text is unchanged.

### `yarn bench` plants a repeated phrase, and fails when a rule it should plant for goes unplanted (#170)

`ngram-repetition` had no plant: the audit that added plants for uncovered rules skipped it. The bench now opens one
more paragraph than the limit with the same pet phrase, 「言うまでもないことですが、」 (「言うまでもないことだが、」 in a plain
document) or "It goes without saying that", once per paragraph. It is planted only where the document, after the
edit, is long enough for chaff to count repetition, so a short sample is left out rather than reported as a miss.

`test/fixtures/bench/plants.yaml` now lists every rule, either with the languages the bench must plant it in or with
the reason it is not planted. `yarn test` fails when a rule is missing from the list or a listed language has no
mutation, and `yarn bench` (even with `--update`) fails when a run plants a listed rule in no sample of a language.

### Documents that mix Japanese and English (#170)

A Japanese paper with an English abstract was read as if the abstract were one long Japanese sentence, because a
Japanese sentence only ends at 。．！？. Now:

- **An English paragraph in a Japanese document is split at English full stops** (. ? !), with the same care for
  abbreviations (`Dr.`, `U.S.`) and years (`in 1997. Programs…`) as in an English document. A period after a Latin
  word that Japanese follows on the same line (`Version 2.0. を使う`, `See Fig. 1. これは図`) still does not end a
  sentence.
- **`max-sentence-length` counts such a sentence in words** and compares it with the English limit for the same genre
  and level (「この英文は 64 語あります（50 語まで）」). A Japanese sentence in an English document is counted in
  characters against the Japanese limit. A number limit in `chaff.yaml` is in the document's own unit, so it applies
  to the document's own sentences only.
- **The language guess leaves reference lists out.** A list under a References or 参考文献 heading is written in the
  language of the works it cites, and a Japanese paper citing many English works was read as English. The heading
  words are in `reference-headings.yaml`. Under a Markdown heading the section runs to the next heading of the same
  level; under a line that holds only the heading word, only the list right after it is left out.

The other rules still run in the document's language only; English-only rules do not check English sentences in a
Japanese document. Language adapters mark such a sentence with `embeddedLanguage` (a new optional field of `Sentence`).

### Japanese speeches written one paragraph per line; subheading lines; 「〜こと。」 items (#170)

A document written one paragraph per line, with no blank line between (the 官邸's 施政方針演説), is now split line
by line even when each block under a heading is short. Whether a document is written this way is decided over the
whole document: the two-sentence lines of every block with more than one line are counted together. Before, each
block had to show enough two-sentence lines on its own, so a speech whose sections hold a few lines each stayed one
paragraph per section, and `max-paragraph-length` reported them. A block that splits on its own still splits, a
block that wraps mid-sentence still does not, and one-line blocks (ordinary blank-line paragraphs) are not counted.

A line that is only a short phrase in parentheses (「（経済再生）」, 「【お問い合わせ先】」, 「（目的）」) is a
subheading. It no longer joins the sentence on the next line, so a finding on that sentence is reported on its own
line, and the sentence's length no longer includes the subheading. Quotation marks 「」『』 are not subheadings, and
neither is a bracketed line in the middle of a sentence, a bracketed note that ends a sentence, or a long one.

`no-mixed-desumasu` no longer counts an ending in 「こと」 or 「もの」 (「〜を保持すること。」, 「〜が可能なもの。」)
as だ・である. Requirements, licence terms and glossaries use this form in both registers, so it votes for neither.
The words are a new lang-ja lexicon, `neutral-ending`. Other nouns before a question or a particle keep the register
of the verb before them (「〜のかな？」 is still plain).

### Corpus: footnote numbers, run-in section titles and Gutenberg's older closing line (#170)

The corpus's HTML converter dropped a footnote mark written as `<sup><a>1</a></sup>` but kept one written as
`<a href="#fn1"><sup>1</sup></a>`, so a Federal Reserve speech read "recessions.1 Over the …" and two sentences
became one. A link to a place on the same page holding nothing but a superscript is now dropped too; a superscript
linking to another page stays. A section title drawn as the bold first line of a paragraph
(`<p><strong>Conclusion</strong><br />In closing, …</p>`) becomes a heading one level below the heading before it,
instead of a line glued to the paragraph; a bold name over a role ("Joshua Gallin" / "Secretary") stays a signature. A Project Gutenberg text now also loses the closing line older eBooks put
before the end marker ("End of Project Gutenberg's Poems, by Emily Dickinson"). Sentence splitting in lang-en is
unchanged: plain text rarely has "word.1 Word", and only markup tells a footnote mark from a number.

### `numbering-gap`: a decimal before a unit symbol is an amount, and 「1.4 本利用ルール」 is a heading number (#170)

A line opening with a decimal followed by a unit symbol ("1.5 mM in each of the four deoxyribonucleoside
triphosphates", then "0.25 mM in dithiothreitol") was read as dotted section 1.5, then 0.25, and reported as a gap
in a US patent. Both language packages now carry a `measure-unit` lexicon (mM, mg, µL, kDa, °C, ℃, % and other
symbols); a dotted number followed by one of them is an amount, not a section. A symbol is only matched when no letter,
digit or hyphen follows, so "2.1 mmap" and "5.2.2 min-fresh" stay section titles, and symbols that start with a
capital letter (Da, Pa, GB) are left out because a section title starts with a capital too.

In Japanese, 「### 1.4 本利用ルールが適用されないコンテンツについて」 was read as 1.4 counted in 本 (the counter for long
things), so the heading was no section and the jump from 「1.1.」 to 「1.4」 in デジタル庁のコピーライトポリシー went
unreported. After a number that opens a line, a counter read across the space is no longer taken when the text after
the space, read on its own, opens with a noun prefix and a noun (本規約, 本サービス, 本利用ルール). 「3 本の鉛筆」 is still 3 counted in 本, and
quantities inside a sentence are read as before (「10 両編成」). The gap is now reported, and 「1.4 本ガイドブックの概要」 in
デジタル庁's area data model is read as section 1.4.

### A library caller gets the BOM and CRLF / CR handling too (#170)

Removing a leading BOM and reading CRLF and CR-only line ends as LF happened only where the command line read a file.
`buildDocument`, `profileFor` and `resolveGenre` now do it themselves, so a program that passes a file's text as it is
(and the `corpus` scripts) reads the same document as the command line. Every offset in the returned document refers
to `doc.source`, the text after this normalisation, not to the string that was passed in; line numbers are the same
either way. `buildStructure` returns only a tree, so its offsets still refer to the text it was given, as before.

A file that starts with two BOMs now loses both. Before, the second one stayed in the text while the Markdown parser
dropped it, so every position in the file was off by one: `# Notes` was read as the heading "Note", and a quoted
sentence lost its last character.
The command line's output is otherwise unchanged.

### A blockquote or list nested thousands of levels deep no longer crashes chaff (#170)

`>>>>…` or `- - - …` nested a few thousand levels deep is valid Markdown, and chaff stopped with "Maximum call stack
size exceeded". Every walk over the Markdown tree and the structure tree now keeps its own stack, so lint, `tree` and
the structure rules read such a document like any other. The output of every other document is unchanged.

### Patent figures, volume numbers and sections of US codes are not reported (#170)

`undefined-acronym` reported the label and the number of a figure or a volume in US patents: "FIG" in "FIG. 1",
"FIGS" in "FIGS. 1A-1C", "XLIII" in "Vol. XLIII" and "II-VI" in "Reactions II-VI". A new lexicon, `abbreviated-label`,
lists short labels written with a full stop before a number (Vol., No., Pt., Ch., Fig., and their plurals), in both
languages. A Roman numeral after one of these or after a division name (Part, Section) is a number, as it already was
after a division name, and so is a short Arabic number, with a letter or not (FIG. 3, TABLE 1, FIG. 1A). Roman numerals
written as a range ("II-VI", "I–III") count as one number, after a label or after a capitalised word. The full stop
is part of the label, so "CH 4" and "PT 3" are still acronyms. English sentences no longer end at such a label before
its number: "FIG." and "1 illustrates …" were two sentences, and so were "Science, Vol." and "347, Issue 6222".

`dangling-reference` reported "§122" and "§1.14" in "35 CFR §122" and "37 CFR §1.14". A section sign (or "Section")
right after the name of a code points into that code, not into this document. The codes are a new lang-en lexicon,
`document-kind` (CFR, C.F.R., U.S.C., U.S.C.A., USC, USCA), with an optional title number before them ("42 U.S.C. §
1983"). A section sign with no code before it is still looked up here.

### A rule's how to fix names the words of the finding (#345)

`preferred-term` printed 「{preferred}」に直してください and `Change it to "{preferred}"` as written: only the
message had its placeholders filled. Every text a finding shows now fills them the same way: the rule's name, why and
how to fix, in the friendly output and in `chaff test`. 「サーバ」 under `prefer: { サーバ: サーバー }` now reads
「サーバー」に直してください. `duplicate-definition`'s Japanese how to fix (「第2条に定める{term}」) had the same slip.

Where there is no finding (`chaff explain`, `chaff rules --json`, the SARIF rule's help, the comment `chaff relax`
writes into chaff.yaml and the site's rule reference), a placeholder now reads as words the rule gives for it under
`placeholders:` in its YAML: 「prefer に並べた使う書き方」, 「第2条に定める〇〇」. A test plants each of `yarn bench`'s
mistakes and fails if any rendered finding still shows a placeholder, and another fails if a rule uses a placeholder
in its name, why or how to fix without giving words for it.

### `latin-spacing` leaves labels and whole dates out of the count (#170)

A label followed by a space and its title is layout, not the writer's spacing habit, but it was counted and
reported as the odd one out. These are no longer counted:

- the numbers of a bulleted list that go up, even when numbers are skipped: outlines (`- 2-19 …`, `- 3 …`,
  `- 3-1…`) and codes of one width, at least three digits, a few apart (`- 1122 医療費控除…`, `- 1124 …`). It
  takes three items in a row. Two numbered items, plain numbers that count things (`- 3 ユーザー`, `- 5 チーム`,
  `- 8 アカウント`; `- 100 ユーザー`, `- 200 チーム`, `- 300 アカウント`) and a list of counts (`- 3 件の修正`) still
  count;
- a number written right after a label word (`問3 ガス…`, `図2`), unless a counter or a particle follows it
  (`図3枚`, `問3の`);
- the space after a numbered division (`第1節 AI…`, `第2章 3つ…`). Without 第 (`1節 AI`) it still counts.

The label words come from a new `numbered-label` word list: 問, 図, 表 and others are written before the number,
and 章, 節, 条 and others after 第 and the number.

Dates:

- **An era year is a date** (`令和8年`, `令和 3 年改正法`, `平成30年度`). The era names come from a new
  `calendar-era` word list. A short year with no era (`3年`) is still a length and still counts.
- **The space in front of a date is no longer counted** (`は 9月`, `は9月`, `午後3時`). A date or a time now
  counts for neither habit, as #290 asked.

A noun followed by its value (`合計 3 件`, `内線 3461`) still counts, because it has the same shape as a count.

### `ngram-repetition` counts whole English words and leaves out listing furniture (#170)

English phrases were counted on 20-character slices, so a reported phrase could start or end in the middle of a
word ("roductivity change a"). They are now counted on runs of whole words at least 18 characters long, the length a
phrase had inside the old slice between its two spaces. Punctuation at a word's edge is not part of the phrase
("described," and "described" are the same word), and case is ignored ("Proposals submitted" at the start of a
sentence is the same phrase as "proposals submitted" in the middle). The finding quotes the phrase as first written.

A phrase made mostly of what a listing repeats on every entry is not counted either: symbols and punctuation, link
text, and bracketed tags, where a tag is a bracket holding one word or a list of single words (`(replaced)`,
`[pdf, html, other]`). A bracket holding a phrase is still the writer's text ("Select Save (if applicable)."). On the
arXiv listing, `" (replaced) [pdf, ht"` is no longer reported. The furniture check applies to Japanese too; no Japanese
finding in the corpus moved.

### Japanese text written with 「，．」 is split into sentences at 「．」 (#170)

Papers and university pages often write 「，」 and 「．」 for 「、」 and 「。」. The Japanese adapter did not count 「．」 as
closing a sentence, so every sentence on one line ran into one: a whole abstract was measured as a single sentence by
`max-sentence-length`, and its middle dots were counted together by `no-nakaguro-parallel`. 「．」 now closes a
sentence after kana, kanji, 「ー」 or a closing bracket (「低下することがある．」「（表1）．」). After a digit it is a number or a
decimal point, so 「１．はじめに」 and 「３．５％」 are read as before. Corpus round 12 added Japanese papers from 保健医療科学 and
自然言語処理 (J-STAGE, CC BY 4.0) and more documents for genres the corpus had few of: a Japanese licence and terms, US
patents, English FAQs, speeches, a novel, poems, an essay, a play and a tech blog post.

## 0.17.0 — 2026-09-30

`legal/statute` now checks numbering, references and definitions the way `legal/contract` does, without
`--experimental`. Two new experimental rules: `stray-space` finds a space inside a Japanese phrase, and `agreement-slip`
finds English words that do not agree ("a decisions", "Your can"). Many false reports are gone. A paragraph of many short
sentences is no longer too long. Japanese `heading-echo` counts content words. Speaker names in plays and minutes are not
sentences. Acronym glossaries, emphasis capitals, J-STAGE and names after a title are not undefined acronyms. Example
asides are not lists. 同項 after another law is not looked up here, and curly contractions count. Genre suggestions are
more careful, the `docs/glossary` preset fits glossaries, and every corpus document is now checked with its preset.

📦 [`chaffjs@0.17.0`](https://www.npmjs.com/package/chaffjs/v/0.17.0) ·
[`@chaffjs/lang-ja@0.16.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.16.0) ·
[`@chaffjs/lang-en@0.15.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.15.0)

### `legal/statute` checks numbering, references and definitions without `--experimental` (#340)

`legal/statute` now turns on the structure rules `legal/contract` does: `numbering-gap`, `dangling-reference`,
`duplicate-definition`, `date-weekday-mismatch` and `total-mismatch`. A 規程 with a missing 第3条 and a reference to
a 第9条 that is not there gets both findings under `--genre legal/statute`, as it did under `legal/contract`. The
statutes in the corpus (the e-Gov laws with 「削除」 articles and 枝番号, the UK Acts, 16 CFR 310, a 通達 and the
規程・規則 documents) give these rules no new findings. Two misfires the measurement found are fixed:

- 「大学院学則第9条の2」 is an article of another document: 学則 joins the words that end a document's name.
- A definition of a term as used at an address (「規則第7条に規定する『個人データ』とは」, 「法第31条第1項第1号の
  『本人の同意』とは」, 「前項第1号に規定する『報道』とは」) is scoped to that article, like 「前項に規定する」 already
  was, and no longer counts as a second definition of the term.

### `undefined-acronym` reads an acronym glossary's headwords as defined when their name follows them (#170)

In a glossary of abbreviations, the headword is the acronym and its name is the definition right after it. The
rule reported the headword anyway. An acronym now counts as defined when it stands alone as a term and the text
directly attached to it spells it out:

- a heading or a line of its own (`## AFD`, `**AFD**`), and the next line;
- a table cell (`| AFD | Area Forecast Discussion |`), and the cell next to it;
- a bold term or a list term with a separator (`**AFD**: …`, `- AFD — …`), and the text after it.

A plain line starting "RTO: …" is not read as an entry, since notes are written that way too, and nothing inside a
code block (fenced or indented) or the front matter counts.

The name is checked the way a bracketed name is: its initials must match the acronym exactly ("At or above" for AOA),
or a single word must hold its letters in order ("Above" for ABV). A name that does not match, or a Japanese name, still
leaves the acronym reported, as does an acronym used in prose with no expansion. The corpus gains the National Weather
Service glossary, letter A (`docs/glossary`); its headwords whose names match are no longer reported, and the acronyms
inside definitions still are.

### `max-paragraph-length` no longer reports a paragraph of many short sentences (#170)

The rule counted sentences only, so text written in short sentences (children's pages, a list of releases, a Q&A)
was reported as a wall: every paragraph of NASA's spacewalk page for grades K-4 was. A paragraph is now reported only
when it has more sentences than the limit and is also longer than that many sentences of ordinary length. That length is
data in the rule's YAML (`full_sentence`, in characters for Japanese and words for English) and is multiplied by the
limit, so the levels, the genres and a number in `chaff.yaml` move both together. The message still gives the number of
sentences. A dense paragraph of long sentences is reported as before. The bench's joined-paragraph plant now joins
paragraphs (across a heading if it must) into one line until both limits are passed.

### The corpus stores 青空文庫 texts without their colophon (#170)

A new `aozora` format for the corpus manifest drops the blocks 青空文庫 closes every file with (底本, 入力, 校正, the
dates, 青空文庫作成ファイル and the note on notation), as the `gutenberg` format drops Project Gutenberg's header and
licence: they are 青空文庫's record of the file, not the author's text, and `latin-spacing` read their spacing as the
work's. The blocks are told by the classes 青空文庫 marks them with; the rest of the page is converted as HTML. The four
青空文庫 documents use it.

### The corpus HTML converter restores a paragraph tag that lost its "<" (#170)

The eCFR serves 16 CFR 310.4(b) with `… 45 CFR 160.103. P&gt;(2) It is …`, the remains of the `<P>` that opened
paragraph (2). A `P>` after a sentence's end and right before a paragraph's designation (`(2)`, `(iv)`, `(A)`) and a
capital now opens a paragraph, so (2) no longer hides inside (1)(v)(D) and `numbering-gap` no longer reports (3) after (1).
`P>0.05`, `P > (2)`, a formula opening a sentence (`P>(2) follows`) and the same text inside a tag stay as they
are.

### `undefined-acronym` reads a single letter joined in front of a word as one name (#170)

In `J-STAGE`, `B-GSM` or `e-Gov` the letter in front makes a new name, so the capitals after it are not an acronym
waiting for its expansion; `STAGE` in 「J-STAGEで公開」 is no longer reported. A letter joined after an acronym
(`ITU-T`, `GOODS-S`) marks a variant of that acronym, which is still reported, and so is an acronym joined of two
longer parts (`RT-PCR`). The same capitals outside the name are counted as before.

### `yarn bench` checks every sample as a genre chaff has, and stops on one it does not (#170)

The policy and note samples were checked as `business/policy` and `business/note`, which are not genres, so they ran
with no genre's settings and nothing said so. A policy (社内規程) is now checked as `legal/statute` and a note to staff as
`business/press-release` (a notice). A sample kind with no genre, or a genre not in `genres.yaml`, now stops the bench.
The bench also plants a mistake only where the genre's preset leaves its rule on, as chaff runs it: under
`legal/statute` the nested-の plant is no longer made in the policy sample, since the legal presets turn
`no-doubled-joshi` off.

### New experimental rule `agreement-slip`: words that do not agree (English) (#170)

Corpus round 9 (#274) found slips no rule caught: "Your can check" and "remains ones of the most intriguing". The new
rule reports a determiner and a noun that differ in number ("a significant changes", "these new version"), a
possessive directly before a verb ("Your can", "their is"), and "ones of the most". "one of the" + a singular noun is
not counted: in the corpus it only misfired ("some one of the name of Cecily"). It counts only forms
with one reading: nouns spelled alike in both numbers ("series", "data"), words the tagger does not know (their number is
a guess), a noun that can also be a verb after a word that can head the phrase ("an individual works", "This results
in"), nouns that modify another noun ("a sales team") and names ("Plan A users") are not counted. The words come from new English lexicons (`singular-determiner`,
`plural-determiner`, `invariant-noun`, `count-adjective`, `dependent-possessive`, `finite-auxiliary`,
`misnumbered-phrase`). The English adapter marks a noun that can also be a verb `AlsoVerb=Yes` and an adjective that can
also be a noun `AlsoNoun=Yes`, and a noun or adjective it does not know `Guess=Yes`. Off for literature and transcripts, like `doubled-word`. Experimental: on the English
corpus every finding is a real slip, but there are too few of them for §21.1.

### `oxford-comma-consistency` no longer reads an example aside or an "and" inside one item as a list (#170)

A list needs three items, and four shapes made two items, or an "and" inside one item, look like three:

- **An example aside.** `the screen lock on your phone, such as a PIN or phone-based fingerprint`: the list starts
  after a word in the new `example-marker` list (such as, including, e.g., i.e., for example, for instance), so this
  is two items. `such as a PIN, a password or a fingerprint` is still a list. When the items after the marker do not
  share a shape, or an "and" has already closed the aside, the marker is not taken as the list's start (`materials
  such as green steel, utilizing …, and adopting …`, `apples, oranges such as navels and mandarins, and pears`). The
  marker is matched case by case, so the initials in `E.G. Evans` are not "e.g.".
- **A pair word.** `the Key Terms between Provider and Customer, and any policies`: the conjunction a word in the new
  `pair-opener` list takes (between … and, both … and, either … or, whether … or), in the same item with no comma before
  it, joins that pair. `between the provider, the reseller and the customer`, `the impact of either option and
  implementation` and `the renderer in both modes and the exporter` are still lists.
- **Modifiers sharing a noun.** `natural and artificial flavor`, `registered or certified mail, or personal delivery`:
  a lone adjective or participle joined to a modifier-plus-noun is one item. `red, white and blue flags` and
  `Federal government, military, and agricultural workers` are still lists.
- **An object inside the last item.** `(updates on the Google Doc, chat in Slack or Google Hangouts)`: when every
  item carries a prepositional phrase, the part after "or" does not, it has the part of speech of the last item's
  object and not of any item's head, and there is no comma before "or", the "or" joins the preposition's objects.
  `requests for records, petitions for waivers and appeals` is still a list.

### 同項, 同号 and 同条 after another law's article are not looked up in this document (#170)

A 同-reference points at the provision cited last, and now also at that provision's document. After 「法第16条第1項」
in a guideline numbered by headings (「1 目的」), 「同項」 is article 16 of the law, not of the guideline, and
`dangling-reference` no longer reports it. The same holds for a continuation (「法第二十九条第一項若しくは第三項」).
After an article of this document (「第三条第二項…同項」) the reference is still looked up here and reported when
missing. In `chaff tree`, such references now carry the `unitWord` of the reference they follow.

### The corpus HTML converter drops players, share rows, language switches and paging bars, and finds the body of a page with no `<main>` (#170)

Corpus round 11 found page chrome in the stored text. Each part is told by its structure, not by a site's class
names:

- **A media player.** The outermost block holding an `<audio>` or `<video>` and no sentence goes with its controls
  ("Embed", "share", "0:00", "Direct link"); the words a browser shows when it cannot play the media do not count, and
  a block with a sentence, a `<figcaption>` or a link to a file other than media (a transcript in PDF) stays. A `role="tooltip"` element ("The code has been copied to your
  clipboard.") goes too.
- **A scripted button.** A `div`, `p`, `span` or `li` with an event handler (`onclick`) that holds only a link ("Start
  Quiz") is a button. A link inside a sentence stays. A rule drawn with characters (`_____`) no longer counts as
  something under a heading, so a quiz's heading with nothing left under it goes.
- **A language switch.** A list whose every link carries `hreflang` and opens a page (not a file), and whose other
  items are only labels ("English", "Español").
- **A row of icons.** The innermost block holding a list with no words (share buttons, social links) and something
  else, when that is only a one-line label ("Share & print", "Share this page"). A label with a sentence, more than
  one line, or a heading beside the icons stays.
- **A paging bar.** The innermost block that opens with a back arrow and closes with a forward one around two or
  more links to pages (not files), with no sentence beside the links (a work's header: "← Gray, John P. | Volume 9 | Green, Duff →").
- **Text marked not to be spoken** (`style="speak: none"`), and a line of nothing but zero-width characters.
- **A page with no `<main>`, `role="main"` or sole `<article>`.** When it has an `<h1>`, only the innermost block that
  holds every heading and at least nine tenths of the text written in sentences, with no sentence before it, is read,
  so a site's menus, side column and footer fall outside. A sentence that only repeats the title (in a breadcrumb)
  does not count. Without an `<h1>`, or when no block qualifies, the whole page is read as before.

Documents fetched from HTML change when they are fetched again.

### The `docs/glossary` preset reads a glossary the way it is written (#170)

A glossary is looked up one entry at a time. Its definitions are noun phrases (「風の吹いてくる方向。」), and sibling
entries share one wording on purpose, so under `docs/glossary` `taigen-dome-in-prose` and `ngram-repetition` are off
and listed under "did not run" with the genre as the reason. An English definition stacks its qualifiers into one
sentence, so `max-sentence-length` allows 40 words at normal (30 strict, 50 relaxed) instead of 25; what it still
reports are definitions packed with lists and long notes. Japanese glossaries keep the usual limit, which already
reported only their longest sentences. Other genres do not change.

### `heading-echo` measures a Japanese sentence in content words, not characters (#170)

In Japanese, `heading-echo` measured what a first sentence adds as its characters, less the part of the heading it
repeats. A character count does not say how much is said: 「会社に勤めています」 adds two words (会社, 勤める) and
「について説明します」 adds one (説明), in the same nine characters. Corpus round 11 found
「こころさんのお父さんは、会社に勤めています。」 under 「こころさんのお父さんの場合」 reported as an echo.

Now, when the parts of speech are read, a Japanese sentence adds little if it has at most one content word that the
heading does not have. A content word is a noun, verb, adjective, adverb or number that stands by itself; particles,
auxiliaries, pronouns, determiners and conjunctions are not, nor are prefixes, suffixes and dependent words (the 「ご」
of 「ご案内」, the 「さん」 of 「こころさん」, the 「いる」 of 「勤めている」) or the 「する」 that makes a verb of a noun
(「説明します」). Words are matched by their base form, so 「変えました」 repeats 「変える」. `lang-ja` marks these
tokens (`Bound=Yes`, `VerbType=Light`), and the count is a pure function in `chaffjs` that takes tokens. English is
unchanged, and so is Japanese read without parts of speech.

On the Japanese corpus documents this only removes findings: the two 「こころさんの…の場合」 sections, changelog entries
that say what was added or how, and a meeting minute that names who explained what. A sentence that only restates its
heading (「詳細：デジタル庁の組織づくり」, 「ブック メニューを拡充しました」, 「キャッシュの仕組みについて説明します。」) is
still reported. Findings a reader might have kept went with them: a talk page's
「一次資料の扱いに関して一つ問題を提起させて頂きます。」 and a changelog's 「スライドショーの機能を強化しました。」, which add
two content words each.

### The corpus checks each document with the preset for its kind (#170)

`corpus/manifest.json` gave every document one of the original ten genres, so `yarn corpus` never ran the presets
added in 0.16.0. Statutes and internal rules, contracts and privacy policies, court decisions, patents, manuals, FAQs,
glossaries, papers, literature, speeches and transcripts now carry `legal/*`, `docs/*`, `academic/paper`,
`literature/*` and `speech/*`, so a regression in a preset shows in `corpus/expected.txt`. The statutes in
`corpus/laws/` are read as `legal/statute`, which names the statute profile; they were already read with it from
their content, and their structure results do not change.

### `stray-space`: a space inside a Japanese phrase (#170)

A new experimental rule reports a half-width or full-width space inside what reads as one phrase: after a particle
(「こころさんが 払った」) or before a word that cannot start a phrase (「アプリ が」, 「確認 しました」). Which joint is
which comes from the parts of speech, so the rule needs the tagger. It takes no side on style: the two kinds of joint
are counted separately, and a space is reported only when the document spaces that kind less often than it does not.
A document that spaces every phrase on purpose (分かち書き in text for children) is left alone. So are spaces
between two nouns (a label and its value, a name, a compound), lines that do not end with a full stop (verse,
labels, table-like lines), headings, tables, a full-width indent, the space after an item mark at the start of a line,
a Markdown line break, quotations in 「」 and boundaries with Latin letters or digits. On the Japanese corpus
(`yarn corpus`), every space it reports is stray except one, which separates a lead-in from its explanation in a
bullet whose line break was lost in conversion; the rule stays experimental until it has been measured further.

### `undefined-acronym` no longer asks to expand emphasis, a month in a date, a surname after a title or a qualified expansion (#170)

Four kinds of capital word that corpus round 11 reported are not acronyms, and are no longer counted:

- **A word in capitals for emphasis.** `the CFPB will NEVER call you`: a word the English dictionary knows only as an
  adverb (NEVER, ALWAYS, ALSO) is read as that word, so any such word is covered without a list. A word that is also a
  noun or an adjective stays counted, because it is often a real name: FAST and EAGLE are a telescope and a simulation
  in the arXiv listing. `NEW` (a label's "NEW formula") joins the `emphasis-word` list beside NOT, AND and ONLY.
- **A month in a date.** `SEP 01, 2022`, `12 SEP 2025`, `Sept. 12, 2025`: English dates now read month
  abbreviations, months in capitals and the `12-SEP-2025` form. A month counts only with a year beside it, so `a SEP
  account` is still an acronym.
- **A surname in capitals after a title.** `former Prime Minister ABE Shinzo`, `Senator HAWLEY.`: the new `name-title`
  word list (President, Minister, Secretary, Governor, Senator, Chief Justice, …) works like the honorifics `Mr.` and
  `Mrs.`, but only where the capital word has a name's shape: a speaker's label at the start of a line (followed by `.` or
  `:`) or the Japanese government's surname-first order (followed by a given name). `the President NASA memo` and
  `The Secretary GDPR: Article 5` are still reported.
- **An expansion whose brackets add a word.** `Partnership On Wide Energy and Resources Resilience Asia (POWERR Asia)`
  and `Historically Underutilized Business Zone (HUB Zone)`: capitalised words after the acronym inside the brackets
  are allowed when the name before the brackets, less those words, spells the acronym. `(NASA Goddard)` does not.

### Genre suggestions: fewer wrong ones, and literature by its content (#170)

The suggestion shown when no genre is set was wrong on three corpus documents. An offer letter that encloses an
agreement was suggested as a contract: a genre can now be suggested by how the body opens (the first line past front
matter and headings), which outweighs any count of lines but not the path. `business/email` opens with `Dear …,`,
`Subject:`, `拝啓` or `件名:`; an addressee line (`〇〇御中`, `To:`) is not a cue, because quotes and proposals open with
one too. A tech blog and a specification were suggested as manuals because of step and procedure headings, which are
as common outside manuals: `docs/manual` is now suggested by its path only.

Literature was suggested by path only. It is now also suggested by content: verse lines for `literature/poetry` (short
unpunctuated lines, many of them), a speaker's name before the line for `literature/play` in Japanese (`妻　　…`), and
spoken lines for `literature/fiction` in Japanese (`「…」と云った`). A 青空文庫 colophon or Gutenberg front matter says
the text is literature but not which kind, so it suggests nothing on its own.

### `empty-conclusion` sends a closing that only repeats the body's numbers (#290, #170)

The filter that picks closings for `chaff test` skipped any closing with a digit in it, taking the digit as
evidence. A 「まとめ」 such as 「以上のように、9月は問い合わせが増え…」 was never sent, though 9月 is the report's month
and the rest repeats the body. A number now counts as evidence only when the closing is the first place it is written.
Numbers are compared as written: a date or clock time with its unit (「9月」, found with the date lexicons that
`latin-spacing` uses), anything else by its digits, so a title's 「9月」 covers a closing's 「9月」 but not its 「9 件」.
Headings and tables are read too; they have no tags, so there a date is told by the unit written right after the
number. A new date or a new target in the closing (「10月1日から」, 「300 件以下」) still keeps it from being sent.
`chaff test` now loads the tagger when a rule it will run declares `uses: [pos]`, so `--dry-run` and a real run
decide the same way whatever the machine checks need.

### `heading-echo` counts only the part of the heading that the sentence repeats (#170)

`heading-echo` reports a first sentence that adds little besides its heading. It measured "little" as the sentence's
length minus the whole heading's, so a sentence that repeats only part of the heading was charged for words it never
used. 「How Do Astronauts Go on Spacewalks?」 followed by 「When astronauts go on spacewalks, they wear spacesuits to
keep themselves safe.」 was reported, as were a 就業規則 article that goes on to set out its sanction and a changelog
entry that says what was rebuilt. Now only the heading's repeated part is subtracted: in English its words that the
sentence also has (a word and the same word with an ending, such as `level` and `levels`, count as one; a word of
punctuation alone never does), in Japanese its characters that a shared trigram covers. The limits are unchanged,
and the change can only report less. A sentence that restates the heading (「Why Do Astronauts Go on Spacewalks?」 →
「Astronauts go on spacewalks for many reasons.」, 「キャッシュの仕組みについて説明します。」) is still reported.

### Corpus round 11: tables, job postings, children's text, letters, a translated speech (#170)

The corpus adds 気象庁「予報用語 風」 (a glossary laid out as a table) and 総務省「マルウェア（ウイルス等）とは？」, which
the table reading now converts, and kinds it did not have: a 厚生労働省 期間業務職員 job posting, a 消費者庁 注意喚起,
国税庁's page for primary-school children, the English version of the Prime Minister's UN speech (a pair with the
Japanese one), a VOA Learning English news story, a NASA Knows page for grades K-4, Login.gov help, a CFPB consumer
warning and Lincoln's letters to Horace Greeley (Wikisource). A さいたま市 recipe, a DailyMed drug label and the job
posting, which names an individual contact person, are kept as URLs only.

### `contraction-consistency` counts `don’t` as a contraction (#170)

The rule compared the text as written, so a contraction with a curly apostrophe (`don’t`, `it’s`) counted as neither
form. A document written in curly contractions with a few long forms was not reported, and one with mostly curly
contractions and a single straight one reported the straight one as the odd form out. The rule now reads `’` and `ʼ`
the way the English tagger does (a `’` between a letter or digit and a letter, and every `ʼ`), so `don’t` and `don't`
are the same contraction. The message names the lexicon's form (`don't`). The apostrophe's shape itself is not
reported: which shape to use is a typographic choice, not a register one, and mixed shapes are common in published
text, statutes included.

### A speaker's name in a play or the minutes is not a sentence (#170)

In a play or a record of what was said, each turn starts with who speaks: `ALGERNON.` on its own line (Project
Gutenberg), `夫` and full-width spaces before the line (青空文庫), `○事務局` or `○委員長（…君）` (minutes, the Diet). chaff
read each name as text. `ALGERNON.` was a sentence of its own, so paragraphs ran one sentence longer; every turn added
a proper noun to `proper-noun-density`; and a name joined the speech after it in `max-sentence-length` and
`ngram-repetition`.

chaff now reads a line-initial name as a speaker's name when it has one of those shapes (also `NAME:`, `Mr. SMITH.` and
`名前「…」`), more than one name of that shape recurs, speech follows each, and such lines start a good share of the
document's paragraphs. Such names are left out of the text the rules read, like a page header; the speech is checked as
before. A single recurring label (`○　注意事項`), an occasional `NOTE:` or `WARNING:`, numbered items and headings
(`一　`, `第一節　`, `A.`), and mixed-case field names (`Title:`, `Notes:`) are not read as speakers. This holds with the default genre too; `literature/play` and `speech/transcript` already
turn these rules off.

## 0.16.0 — 2026-09-30

Pick the kind of document, and chaff checks it as that kind. New genres cover contracts, statutes, court decisions,
patents, manuals, FAQs, glossaries, papers, fiction, essays, poetry, plays, speeches and verbatim records, each measured
on real documents of its kind; with no genre set, chaff suggests one instead of guessing. The documentation and the
Claude Code skill now start from that choice. `names:` in `chaff.yaml` lists the team's own names, and a genre or profile
chaff does not know stops the run. Many false reports found on real documents are gone: Japanese descriptive and legal
passives, honorifics, mimetics and 畳語, dates in `latin-spacing`, 「前契約の第9条」, one-paragraph-per-line texts,
English curly apostrophes, restricted superlatives, appositives read as lists. `excessive-hedging` catches a hedge
stacked in one sentence, English messages agree with their counts, and `chaff test` follows the document's language. The
corpus adds literature, speech, glossaries and more, its converter reads tables and keeps U+3000, and a weekly run
reports dead sources.

📦 [`chaffjs@0.16.0`](https://www.npmjs.com/package/chaffjs/v/0.16.0) ·
[`@chaffjs/lang-ja@0.15.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.15.0) ·
[`@chaffjs/lang-en@0.14.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.14.0)

### The Claude Code skill picks the genre first (#170)

The skill that `chaff skill` installs now starts from the kind of document: name it from the document (`chaff
genres` lists them), or run once and take the genre the header suggests, then run with `--genre` (or write it with
`init --genre`) and check the header before reading the findings. A rule the genre turns off is the preset's
choice, and the skill leaves it off unless asked.

### The documentation starts from picking the kind of document (#170)

README, the npm README and the site guide (getting started, configuration and commands, in Japanese and English) now
begin with choosing the genre: a table of every genre with what it is for, the commands (`--genre`, `init --genre`,
`genres`), and what the screen says when no genre is set. The site has a Genres page built from `genres.yaml`: each
genre's summary, the rules it turns off and the experimental ones it turns on, and the profile it reads with. `--help`
says that `init` asks for the genre and that `genres` says what each is for. A test keeps every genre in the pages that
list them by hand.

### chaff suggests a genre when none is set, and `chaff init` asks for one (#170)

A file with no genre set (none on the command line, in chaff.yaml or its front matter, and none guessed from its
path or headings) is checked as `blog/tech`. When it looks like another kind, the screen now says so under the header
and again after the not-run list, in the file's language:

```
contract.md   blog/tech · 日本語   ジャンルは既定から
   契約書・規約のようです。--genre legal/contract を試せます
```

The suggestion never changes the run: switching silently would change what an existing run reports. Each genre's
cues are data in `genres.yaml` (`suggest:`): path patterns, and per language a line pattern with how many lines must
match (「本契約」「以下「甲」」, `this Agreement`; 「○委員長（…君）」 speaker lines; 【請求項】; `delivered the opinion of the
Court`), and a genre that reads with a profile is suggested when the content has that profile's shape. The genre whose
cues the file meets most strongly wins. On the corpus, the suggestion names the right kind for most statutes,
contracts, judgments, patents, FAQs, glossaries, transcripts and papers; literature has path cues only.

`chaff init` at a terminal lists the genres with what each is for and asks for one (a number or a name; Enter for
`blog/tech`). `chaff init --genre <genre>` chooses without asking, and a script or CI is never asked. The written
chaff.yaml names what the genre is for in its comment.

### Genres for contracts, statutes, manuals, papers, literature and speech: pick the kind of document (#170)

A contract, a statute or a novel was checked against blog rules unless its writer knew better. chaff now ships
presets for the common kinds of document, each a genre in the new `genres.yaml`:

| Group | Genres |
| --- | --- |
| legal | `legal/contract`, `legal/statute`, `legal/judgment`, `legal/patent` |
| docs | `docs/manual`, `docs/faq`, `docs/glossary` |
| academic | `academic/paper` |
| literature | `literature/fiction`, `literature/essay`, `literature/poetry`, `literature/play` |
| speech | `speech/address`, `speech/transcript` |

A genre is data: the level each rule runs at (`rules:`, on a group or a genre, under chaff.yaml's own `rules`), and
the document profile it reads with (`legal/statute` reads with `statute`). A rule the genre turns off is listed under
"did not run" with the genre as the reason, and chaff.yaml can turn it back on. The levels were measured on the
corpus documents of each kind:

- legal: long sentences and paragraphs are the form, so `max-sentence-length` and `max-paragraph-length` have
  wider limits (wider still for statutes and judgments), and the rules that only flag legal drafting's form are off
  (repeated terms and heads, the passive, noun compounds, の chains). `legal/contract` turns on the experimental
  structure checks a contract is read against: references to clauses that are not there, numbering gaps, terms
  defined twice, a weekday that does not match its date, and totals that do not add up.
- docs: a help page's first line repeats its heading, and it makes no claims to back up.
- academic: the passive and hedging are the norm; sentences may run longer.
- literature: length, rhythm, repetition and register are the author's; only what one work holds itself to runs.
- speech: greetings and thanks are a speech's form; a transcript is what was said, so none of its style is checked.

`chaff genres` lists every genre under its group with what it is for, in the output language, and how to use one.
`rules --json` and `explain` show a genre's level as the one in effect, and now read `--genre` as a check does (before,
they took the genre only from chaff.yaml). `tree` and `cite` read with the genre's profile. The genres that were there
before are unchanged, and so is every check's result for them.

### 「（1）」 directly under an article with body text is an item of the unnumbered first paragraph (#170)

In 東京大学学位規則, 第3条 reads 「第3条　…次のとおりとする。」, then (1) (2) (3), then 「2　…」. The (1) (2) (3)
were read at paragraph depth, so paragraph 2 looked like their sibling and `numbering-gap` reported 「（3）」の次が「2」.
When the article's own line carries body text, that line opens the unnumbered first paragraph, and a parenthesised
number right under it is now an item of that paragraph (3.1.1, 3.1.2), as 一 and 二 already were. 「第3条第2号」 then
finds it. An article line with only a caption (「第1条（目的）」, 「第1条 総則」) or nothing after the number keeps
the old reading, where (1) is at paragraph depth.

### The weekly corpus run reports dead sources and upstream changes (#170)

The weekly workflow now refetches every document kept as a URL, not only the ones that may not be redistributed. A
committed document is fetched into a temporary directory and compared with the committed copy, which is never
rewritten; a difference is reported as "source changed upstream". A fetch that times out or gets a 5xx or 429 is
retried with backoff; one that still fails, or gets a 404, is reported with its error instead of being skipped with a
warning. Any of these, or a drifted result, fails the run and opens or comments on one issue. `yarn corpus:health` runs
the same check locally.

### English: a curly apostrophe is read like a straight one (#170)

The English tagger split a contraction written with a curly apostrophe: `that’s` became `that` / `’` / `s`, with `s`
read as a noun, while `that's` was read correctly. Published text (GOV.UK, 18F, anything from a word processor) uses
the curly form, so every rule that reads parts of speech saw a broken sentence: `oxford-comma-consistency` reported a
list that was not there, `agentless-passive` and `expletive-construction` missed `It’s written` and `There’s`, and the
stray pieces counted as words in `adverb-overuse` and `proper-noun-density`. A `’` between a letter or digit and a
letter (`don’t`, `team’s`, `1990’s`) and every `ʼ` (U+02BC) are now read as `'`. A `’` with no letter after it stays a
closing quote (`‘like this’`), so a plural possessive (`the users’ files`) is still read as a quote. Spans still point
at the source as written; a word's surface is the straight form, so a lexicon entry such as `in today's fast-paced
world` (`padded-intro`) also matches `In today’s fast-paced world`. `contraction-consistency` compares the text itself
and does not yet treat `don’t` as `don't`.

### 「前契約の第9条」 is another document's article, the same as 「前契約第9条」 (#153)

`dangling-reference` reported 「乙は、前契約の第9条に従う。」 because the article was looked up in this document: a
document name was recognised only when it touched the article number. A name joined to the reference by 「の」 now names
the document too (原契約の第8条, 旧規程の第3条, 同契約の第7条, 個人情報の保護に関する法律の第3条), and a chapter or a
following 「及び第10条」 goes with it. The particle is data, in the new `name-joiner` lexicon; the name must still end
with a word from `document-kind`.

A name that starts with 本, 当 or この (本契約の第9条, この契約の第9条, この法律の第9条) or is a kind word alone
(契約の第9条) still points into this document and is still reported when the article is missing. この is new in
`self-prefix`, so 「この法律第9条」 without 「の」 is now read as this document's article too.

### `oxford-comma-consistency` reads fewer non-lists as lists (#170)

A participle phrase, an appositive and a coordination inside one item of a list were read as a list of three:
"It comes from Latin, meaning ship or boat", "He was found guilty by the judge, sitting without a jury, and
sentenced", "two HPV types, HPV16 and HPV18, that account", "prohibition of unreasonable searches and seizures, and
the Eighth's ban". Now:

- An item that opens with a participle starts a participle phrase, not a list item, unless the first item holds the
  same kind of participle or the other items open with verbs. A list inside the phrase is still judged
  ("programs, including the grants office, the help desk and the travel team"). Words the tagger reads as nouns but
  that open such a phrase ("meaning") are in the new lang-en lexicon `participle-word`.
- "Noun, X and Y," with no comma before "and" and no verb in X or Y is an appositive. A real list of three in the
  same shape is left unjudged; with a comma before "and" it is still a list.
- An "and" followed by ", and" (or ", or") and an item of the same shape joins words inside one item; followed by
  a clause ("apples, pears and plums, and went home") it still ends the list. A list closed by "and" is not continued
  by the items after it.

English -ing verbs now carry `VerbForm=Ger`, so a present participle is told apart from a past one.

### `title-case-consistency` does not count acronyms as Title Case (#170)

A word in capitals ("PR", "FCPs") is capitalised in either style, so it is no longer evidence of Title Case.
"Opening a PR" and "Proposed FCPs" are left unjudged; "Using the API Client" is still Title Case.

### The corpus HTML converter reads a table of sentences (#170)

A glossary, a list of infection routes or a report's footnotes written as an HTML table disappeared from the stored
text, because every table was dropped. A table where at least half of the rows end a sentence in some cell is now
read: each cell becomes a paragraph of its own (like a term and its definition in a `<dl>`), the caption comes
first, a row of nothing but header cells goes, and a cell that starts with a number and ends no sentence (a row
number, a range of figures) goes. Any other table (figures, dates, names) is dropped as before; a point inside a
cell ("H.Con.Res. 218") is not a sentence's end. Documents fetched from HTML change when they are fetched again.

### The corpus HTML converter keeps U+3000 and drops text written for a screen reader (#170)

The converter behind `yarn corpus:fetch` collapsed every run of whitespace, U+3000 included, so 「2　学士」 was stored
as 「2 学士」 and a clause number lost the full-width space that marks it. Only markup's own spacing collapses now.
It also drops text that a sighted reader never sees: an element whose class follows a screen-reader convention
(`sr-only`, `visually-hidden`, `govuk-visually-hidden`, `screen-reader-text`, or exactly `hidden`), unless a variant
such as `md:block` shows it on some screens, and a skip link's target (an anchor with no `href` and `tabindex="-1"`
alone on its line, such as 「ここから本文です。」). A block of nothing but links to other pages that closes the page (「一覧に戻る」) is dropped
like the menus above the title (a link to a file, such as an appendix in PDF, stays), so a site's trailing `## 新着記事` no longer follows a speech as its only heading. Documents fetched
from HTML change when they are fetched again.

A heading numbered like a statute's paragraph (`## 4　適用除外`) is now read as a chapter number, never as a
paragraph of an open article, so `numbering-gap` no longer reports a guideline's chapters as gaps in a paragraph list.

### `names:` in chaff.yaml: the team lists its own names (#170)

`max-kanji-continuous` reported official names such as 個人情報保護委員会 and 国土交通省鉄道局総務課, and the dictionary
cannot say they are names: it splits them into common nouns (厚生 + 労働省). A team now lists its own names under `names:`
in chaff.yaml, as it lists its jargon. A listed name matches as written and is read as one name:

- `max-kanji-continuous` does not count it; kanji before or after it are measured as separate runs, so
  「個人情報保護委員会事務局総務課長補佐」 still reports 「事務局総務課長補佐」;
- `ngram-repetition` does not count a phrase that touches it;
- `undefined-acronym` does not ask to expand it, or an acronym inside it (`NTT` in `NTT Docomo`);
- `proper-noun-density` counts it as one proper noun however many words it splits into.

`names` must be a list of names (a number such as `2025` is read as text); any other value, or an entry that is not a
name, is skipped with a message in both languages. A name wrapped across a line in the source still matches. `chaff init` shows the key, commented out. chaff ships no names of its own.

`max-kanji-continuous` also leaves out a run of kanji that fills a 「」 or 『』 quotation exactly
(「英国大使館別荘記念公園」), even without `names`: the brackets mark it as one quoted name, the same trade-off
`latin-spacing` and `no-doubled-joshi` make for quotations. A quotation that also holds kana is measured as before.

### doubled-word does not count a Japanese verb or adjective repeated in its continuative or imperative form (#170)

Fiction, plays and poems repeat a word to press it: 「流せ流せ」「待て待て」「死ね死ね」「長く長く」. The analyser
splits these into two identical verbs or adjectives, and doubled-word reported them as a word written twice. An
independent verb or adjective repeated in a form that does not end the sentence (continuative 連用形 or imperative
命令形) is now read as reduplication. Still reported: a repeated terminal form, a non-independent word
(「くださいください」), a one-character word (「確認ししました」), and a repeat followed by an ending
(「確認できできます」), which is a stem written twice.

### doubled-word does not count Japanese mimetics, 畳語 written without 々, or 「売り売りて」 (#170)

The analyser splits a kana mimetic it does not know into whatever words match its sounds (すうすう → 吸う + 吸う,
しだいしだい → two suffixes, たんたらたら → a noun and two auxiliaries), and a 畳語 written without 々 (家家, 朝朝)
into two nouns; doubled-word reported them as a word written twice. Now read as reduplication:

- a whole hiragana word repeated where an adverb stands, before と or に or at a line end
  (「きしきしと」「ちょんちょんと」「すうすうと」「しだいしだいに」「あはれあはれ」); a verb read there counts only
  with a two-mora root, the shape of a mimetic (すう);
- two identical auxiliaries with no predicate before them that read together as one adverb (「たんたらたら」);
- a one-kanji noun doubled, when the kanji takes 々: the analyser's dictionary reads 家々 as one word, and the new
  `iteration-kanji` word list holds those it does not know (朝々, 神々);
- a 五段 verb's continuative repeated before て (「売り売りて」「行き行きて」); 「日毎日毎」 joins 「毎日毎日」 in the
  doubled-word word list.

Still reported: particles and auxiliaries after a predicate (「のの」「をを」「着いたらたら」), a suffix attached to a
noun (「田中さんさん」), a kana word that does not stand as an adverb (「まとめまとめを」「まとめまとめ、」), a
katakana word (「ユーザーユーザー」), a longer kana verb (「できるできると」), a one-kanji noun that has no
々 form (「法法の」, and 「金金と」, which only emphasis tells from a slip), a doubled two-kanji noun (「確認確認」), and
「くださいください」 and 「できできて」.

### A tenth round of corpus kinds: fiction, essays, poetry and plays in Japanese and English, and more (#170)

The corpus adds, committed as public domain: 夏目漱石「夢十夜」, 寺田寅彦「天災と国防」, 石川啄木「一握の砂」 and
岸田國士「紙風船」 from 青空文庫, and Gilman's The Yellow Wallpaper, Thoreau's Civil Disobedience, Frost's A Boy's
Will and Wilde's The Importance of Being Earnest from Project Gutenberg. URL only: a J-STAGE abstract page, a
Japanese Wikipedia talk page, the minutes of a 厚生労働省 council, 東京大学学位規則, and a MyPlate recipe. A Project
Gutenberg eBook (format `gutenberg`) is stored as the work alone, without Project Gutenberg's header and licence.

### Japanese `agentless-passive` leaves descriptive and legal passives alone (#290)

The rule is about a passive that hides who is responsible (「二次被害は確認されていません」「〜が検討されています」). On
the corpus's business documents most of its findings were passives where no one is hiding: a rule's scope
(「次の各号が適用される」「法令上定められていない」), what a document says (「ガイドラインに記載されている」「図に示されて
いる」), a classification (「3 つに分類されている」). These are no longer reported:

- `stative-passive-verb` in `@chaffjs/lang-ja` now holds rule, document-content and state verbs (適用, 規定, 定める,
  分類, 構成, 位置付ける, 記載, 示す, 言及 …). A サ変 noun is matched before する. An event in the past
  (「割引が適用されました」「新しい規程が定められた」) is still reported. 求める and 認める are left out:
  「一定の協力が求められます」 hides that the writer's organisation is the one asking, and 「不正アクセスは認められて
  いません」 hides who looked.
- A passive in a conditional clause (「立証されれば」「整理されていると、」) or followed by a tendency word
  (「理解されやすい」「解釈され得る」) is not reported. 「見直されなければなりません」 is an obligation and still is.
- A れる attached directly to an ichidan verb (a ら抜き form, or a typo the parser read as passive) and an ichidan
  られる followed directly by ない or ず (「他人は変えられない」, a potential) are not passives.

The rule stays experimental: most of what remains on business documents is a generic action (「使用されます」「行われ
ます」) that morphology cannot tell from a hidden actor.

### `sasete-itadaku` lets the number of uses its message allows pass (#170)

The message says 「3 回あります（3 回まで）」: three uses are allowed. The rule nevertheless reported a document with
exactly three, so it spoke at the limit its own message allows. It now reports only when a document uses the form
more often than the limit; at `strict` one use passes, as the rule's reason (once is polite) says. A numeric setting
such as `sasete-itadaku: 3` now means three are allowed, as it does for the other rules whose message states a limit.

Every other rule whose message states its limit already agreed: a value equal to an upper limit ("N まで", "limit N",
"N% allowed") passes, and so does a value equal to a lower limit ("N% 以上ほしい", "want N%"). A new test holds this
for every such rule in both languages.

### `excessive-hedging` reports hedges stacked in one sentence (#290)

The rule measured only hedges per 1000 characters and skipped documents under 500 characters, so a short report
with 「〜という状況であると考えられます」 got nothing, and on the corpus it had never fired. It now also reports a
sentence that stacks two or more hedging devices in one clause (「〜という状況であると考えられます」「〜かもしれないと思われます」
「〜かと思われる可能性があります」, "may possibly", "it could perhaps be argued"), on a document of any length. At least one device
must be a hedge; the others may be words that soften without hedging on their own, from the new lexicons `hedge-frame`
(「という状況だ」「かと」, may, might, could). Hedges that say where a claim holds rather than how sure the writer is
(`hedge-scope`: 「場合がある」, "in some cases") never stack. Punctuation and a conjunction such as "and" end a clause, and a
hedge in a quotation is the speaker's. A sentence reported this way is not reported again by the density check. The
Japanese hedges are matched by their base form, so 「と思われる」 also finds 「と思われます」 and 「と思われた」; English gains
"perhaps", "possibly", "presumably", "conceivably", "apparently" and "seemingly". A rule can now give a message per way
of finding (`messages`, chosen by a finding's `variant`), and the rule reference shows both.

`excessive-hedging` stays experimental. On the corpus the stacked check fires seven times, and each finding was read and
judged right; on `examples/` it fires never. Seven findings, one of them Japanese, are too few to show a false-positive
rate under 5%, and promoting the rule would also turn on its density check, which still has not fired on a real
document. Pass `--experimental` to run it.

### A paragraph written one per line is counted line by line (#170)

Text that puts each paragraph on one line with no blank line between them (青空文庫 texts, minutes, HTML that breaks
lines with `<br>`) was read as one huge paragraph, so `max-paragraph-length` reported a whole essay or a whole set of
minutes as a single paragraph. Such a paragraph is now split at the line breaks where a sentence ends, and each part
is counted as a paragraph. Sentences are not changed: a sentence that runs over a line break stays whole, and a
speaker's name on its own line stays with what they said.

Only a paragraph of that shape is split. At least half of its lines must end a sentence, so a paragraph wrapped at a
fixed width stays whole. Several lines must each hold two or more whole sentences, so a paragraph written one sentence
per line (a common Markdown style, in English above all) stays whole and is still reported when it is long. The rules
that count paragraphs (`paragraph-length-variance`, `preamble-length`) see the same parts.

### `unqualified-superlative` leaves an English amount or a restricted superlative alone (#170)

"The most" followed directly by a noun names an amount, not a boast: "the most work", "the most students", "for the
most part". A superlative that a clause or a word after it restricts already says what it is the most of: "the best we
have measured", "the threats that we have seen", "the most scalable option discussed", "the best possible outcome",
"the most restrained manner possible". None of these is reported any more.

"The most powerful tool", "the best solution on the market" and "the best solution ever" are still reported. The
words come from four new English lists: `superlative-amount`, `relative-word`, `subject-pronoun` and
`superlative-bound`. Japanese has none of them, and its findings are unchanged.

### `latin-spacing` leaves dates and clock times out of the count (#290)

「9月」「8月」 were counted as digits packed against the next Japanese character, so a report that spaced its counts
(「412 件」「6.2 時間」) was told its month names were the odd ones out. A date or a time written with units is packed by
convention, so the inside of one no longer counts for or against either habit: the space between a number and its
unit, and between one unit and the next number (「2026年9月30日」「10時5分」, also when written 「2026 年 9 月」). What
makes a date is read from the words after the number, with three lexicons in `@chaffjs/lang-ja`: `calendar-unit`
(月, 時, 時半: the number names a month or an hour on its own), `calendar-year-unit` (年, 年度, after a number of four
digits) and the existing `date-time-unit`, now in order from the largest unit, which joins 日, 分 and 秒 to a date when
they follow a larger unit (「10月1日」「15時30分」). A length stays a count: 「3ヶ月」「3 時間」「3日間」 are other words,
and 「5日で」「5分」「3年」「5分30秒」 standing alone cannot be told from a length, so they count as before. The space
before a date (「は 9月」) is the writer's habit before any number and still counts. A year after an era name
(「令和8年」 on its own) still counts.

### A report or a proposal is checked for a padded opening and an empty closing (#290)

`--genre business/report` checked less than naming no genre at all. `padded-intro` (「近年、」, "in today's fast-paced
world") ran only on blog posts, so a report that opened with filler was reported under the default `blog/tech` and not
once it was called a report. `padded-intro` now runs on `business/report` and `business/proposal` too, and
`empty-conclusion` (a closing that only restates the body) is listed for `chaff test` there. Press releases, e-mails and
meeting notes are left out: their first lines give a reason or the business at hand (a fee notice's 「昨今の人件費の上昇のため」
was the only place the rule fired on a business document in the corpus), and their last lines are greetings.

`agentless-passive` and `excessive-hedging` stay experimental. On the corpus's business documents `agentless-passive` is
mostly wrong (descriptive, legal and relative-clause passives such as 「適用される」「分類されています」, "is assigned"), and
`excessive-hedging` has never fired on a real document, which is not yet evidence that it is right. Pass
`--experimental` to run them.

### English messages agree with their counts (#170)

An English message said "(1 such words)", "appears 1 times" or "1 of 1 sections" when the count was one. A rule's
message can now choose a form by a value. `{count|word|words}` gives "word" for exactly one and "words" for anything
else. So `{count} such {count|word|words}` reads "1 such word" and "2 such words". A verb agrees the same way
(`{count|has|have}`).

Every English rule message that carries a count uses it. The rule reference on the site shows each form as its
plural. The command line agrees too: `--watch` says "2 → 1 finding". A contract whose numbering could not be read says
"only 1 was read as a numbered line". Japanese messages are unchanged.

### `concrete-evidence-density` leaves the entries of a glossary alone (#170)

A glossary or an A to Z style guide was reported entry by entry, because a definition carries no number, code or link.
Entries are now recognised by structure: headings of a single letter (`## A`, `## B`, `## あ`, `## い`) with nothing under
them but deeper headings, two or more of them in a row and in the order of their letters, divide an index when most of
the headings right under them start with their letter (case, accents and voicing marks aside, katakana read as
hiragana). Every section under such a divider is an entry, and entries are neither reported nor counted in the section
total. The rest of the document (the introduction, "how to suggest a change") is checked as before, and so are FAQs,
sections headed by a single word or phrase, and sections merely grouped under `## A` / `## B`. An index divided by `あ行`,
or whose entries sit at the same heading level as the letters, is not recognised.

### A document profile chaff does not bundle stops the run instead of turning profiles off (#170)

A `profile` in `chaff.yaml`, or in one of its `by_path` entries, that names no bundled profile (`profile: statue`)
chose nothing and also stopped the profile from being chosen from the content, so it acted as `none` without a word:
a statute lost its addresses and article captions. It now stops before checking anything, and says where the profile
was written and which profiles there are, `none` included. Profiles come only from the bundled `profiles/*.yaml`, so
there is nothing else a name could mean. The commands that read no document (`genres`, `init`, `rules`, `explain`,
`relax`, `strict`, `off`, `skill`) still run with such a `chaff.yaml`.

### `chaff test` speaks English to English documents (#170)

`chaff test` printed its screens in Japanese whatever the document, `chaff.yaml` or the terminal said: the banners over
the machine and AI findings, the AI findings themselves, the `--dry-run` plan and its total, the notice when the checks
that read meaning could not run, the hint on setting a key, and the closing tally. Each file's banners, findings and
plan now follow that file's language. The closing lines (the total, the notice, the key hint and the tally) follow the
files' language when they share one and otherwise `chaff.yaml`'s `language`, then the terminal's locale, as lint's
closing line does. "No Markdown found" follows `chaff.yaml`'s `language`, then the locale. The Japanese text is
unchanged.

### The corpus's converters decode every HTML character reference name and read an attribute value that holds markup (#170)

A named character reference outside the converters' short list stayed in the text as written: `Vissing-J&oslash;rgensen`
in the FOMC minutes, `records&thinsp;[1]` in a Federal Register notice, `2,088人&divide;814,793` in a MHLW Q&A. The
HTML and wikitext converters now decode every name of the HTML standard (the `character-entities` table, already in
the workspace under the Markdown parser and now a root dev dependency), matched as written: `&Oslash;` is Ø and
`&oslash;` is ø, a name with digits (`&frac12;`) is read, and a name that is not in the table (`&NBSP;`,
`&constructor;`) stays as written. A named space (`&nbsp;`, `&thinsp;`, `&ensp;`) is a plain space, as `&nbsp;`
already was; a numeric one (`&#160;`) keeps its character.

An attribute value holding markup, such as GOV.UK's history banner
(`title="This was published under the <span lang=&quot;en&quot;>…</span>"`), ended its tag at the first `>` inside
the value and left a stray `…government">` line. Before anything else reads the page, the HTML converter now writes
each `<` and `>` inside a quoted attribute value as a character reference, which means the same in a value, so every
tag scanner reads the whole tag. A quote opens a value only after `=`; a comment, a script and a style are not read as
tags, and a `<!--` inside a value no longer opens a comment. Converted again, the corpus's pages change only where such a reference stood.

## 0.15.0 — 2026-09-30

chaff reads more kinds of text without stumbling. A file with Windows or classic Mac line breaks, a byte order mark, an
emoji after a number or one very long line is read as the writer sees it, and a genre chaff does not know stops the run
instead of checking nothing. `chaff eval` speaks the documents' language, and English no longer counts a sentence's first word as a name. Many false reports found on real documents are
gone: `undefined-acronym` leaves domain names, date placeholders, name numerals, HTTP methods and document numbers alone;
`agentless-passive` knows Japanese honorific れる/られる and 「〜と呼ばれる」; `latin-spacing` and `heading-echo` skip
quotations; `date-order` stays silent on a list sorted by name; a reference wrapped across lines, or to a hyphenated tag
the document lists, names the other document. The corpus gains more rounds of kinds — parliamentary minutes,
regulations, patents, court decisions, specifications, style guides, glossaries, a speech and more — and `yarn bench`
plants mistakes for more rules.

📦 [`chaffjs@0.15.0`](https://www.npmjs.com/package/chaffjs/v/0.15.0) ·
[`@chaffjs/lang-ja@0.14.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.14.0) ·
[`@chaffjs/lang-en@0.13.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.13.0)

### A word capitalised only because it starts the sentence is no longer counted as a proper noun in English (#170)

The English tagger marks every capitalised noun and adjective as a proper noun, so the first word of a sentence
(`Containers start in seconds.`, `Traditional servers were slow.`, `Use the scheduler.`) was counted as a name, and
`proper-noun-density` reported handbooks and guides whose names were few. `@chaffjs/lang-en` now reads the first word
of a sentence again in lower case when it is written with one leading capital, the tagger tagged it as a proper noun,
and the tagger's own vocabulary knows the lower-case word and never as a name. It takes the part of speech the tagger
gives the lower-case word in the same sentence. A word the vocabulary does not know (`Kubernetes`, `Congress`), a word
it also knows as a name (`May`), a word in capitals (`API`) and a capitalised word inside a sentence stay proper nouns.
In the corpus this only moves `proper-noun-density`: its density falls on most English documents and the finding goes
away where common words had pushed it over the limit.

### A genre chaff does not know stops the run instead of checking nothing (#170)

A `genre` in `chaff.yaml`, or in one of its `by_path` entries, that is not in `npx chaff genres` matched no rule: chaff
reported no findings, listed no rule as not run, and exited 0. It now stops before checking anything, as `--genre`
already did, and says where the genre was written and which genres there are (`--genre`'s message lists them too now).
A front matter `genre:` that is not a genre is not an error, since front matter often belongs to another tool: the file
falls back to the path, the content or the default as before, and chaff now says on standard error, in the document's
language, that the value was not read. The commands that do not read a genre (`genres`, `init`, `tree`, `cite`, `relax`, `strict`, `off`, `skill`)
still run with such a `chaff.yaml`.

### `chaff eval` speaks English to English documents (#170)

`chaff eval` printed its whole report in Japanese, whatever the language of the documents it measured and whatever
`chaff.yaml` or the terminal said. The report now follows the documents' language, as lint's screen does (eval
measures one language at a time, so there is one). Its refusals (no Markdown found, languages or genres mixed, no such
rule) follow `chaff.yaml`'s `language`, then the terminal's locale. The Japanese text is unchanged.

### `undefined-acronym` on HTTP methods, document numbers, "=" definitions, ONLY and series numbers (#170)

Five kinds of capitals were reported as acronyms with nothing to expand:

- **HTTP methods** (GET, POST, "non-GET requests"): words, not abbreviations. They come from a new `http-method` word
  list in each language package.
- **Document numbers**: the capital word right before a hyphenated number with a part of three digits or more is part
  of the number (SP 800-61, NSF 19-582, IEC 19757-2). The word before it is still counted (NIST in "NIST SP
  800-61"), and so is a word before a number with no hyphen (RFC 9110), a version (SDK 3.1), a range of years
  (FY 2024-25), two numbers of the same width going up (SLO 100-200, SLA 500-599), which are a range, or two-digit
  parts (BOD 25-01), which cannot be told from a range, a score or a date (SRE 1-2, 01-02).
- **Symbols defined with "="**: "where N = number of cases, EH = total hours worked" defines EH after it is used.
  A value (EH = 2,000, EH = 40h) or another acronym (EH = SRE) is not a definition. A word as the value
  (SRE = enabled) reads as a one-word definition: a capital name given a value is a setting, with nothing to expand.
- **ONLY** in capitals for emphasis joins `emphasis-word` next to NOT and AND.
- **Series numbers**: a Roman numeral of I, V and X that stands alone with a period at the start of a sentence or
  after the end of one ("… Filter. VII. Water-Bearing Objects", "Euclid. II. The VIS Instrument") is a number.
  After a bracket ("(MEGAFLOW) XII.") it is still counted, since "(adult dose) IV" is written the same way.

### `agentless-passive` leaves Japanese honorific れる/られる and 「〜と呼ばれる」 alone (#170)

Honorific れる/られる names the person who acts as the subject, so no actor is hidden. lang-ja now drops
`Voice=Pass` where the form shows it is honorific: after おる (「参加をしておられました」), and after an intransitive verb,
which has no passive that makes the one acted on the subject (「町へ来られ」「熱心に取り組まれ」「委員を辞任され」「参加されていて」). A glossary's naming
passive 「〜とも呼ばれています」 is dropped too: it gives a name, it does not hide who called it so. The verbs are lexicons in
`@chaffjs/lang-ja` (`intransitive-verb`, `naming-verb`). Real passives stay: 「方針が決定された」「〜と判断されました」
「若松謙維君が選任されました」「会議に呼ばれた」「連れてこられた」, and so does an honorific of a transitive verb
(「林参考人も言われました」「お客様が受けられた」): IPADIC does not mark honorific or transitivity, and a person as the subject
is as often the one acted on. お・ご・御 before される is not read as honorific either (「お会いされた」): the humble
「ご用意する」 has the same form in its passive (「資料がご用意されました」). Accepted limit: an intransitive verb's
adversative passive (「突然、家に来られて困った」) has the honorific's form and is no longer reported. Found in a 紀美野町 mayor's message, a 国会 transcript and
総務省's cyber security glossary in the corpus.

### A file with Windows or classic Mac line breaks, or a byte order mark, is read as the writer sees it (#170)

A file whose lines end in a lone `\r` (classic Mac) was read as one line: every finding pointed at line 1, and `chaff
tree` found no articles in a statute. A file that starts with a byte order mark had every quote and every masked span
one character off, so a quoted sentence lost its last character. Front matter in a file with `\r\n` line breaks, or
after a byte order mark, was not read, and the genre it names fell back to the default. chaff now drops a leading byte
order mark and reads `\r\n` and `\r` as `\n` whenever it reads a document (lint, `tree`, `cite`, `test`, `eval`,
`feedback`). Line and column numbers are the file's own.

### A Zenn article's `type: "tech"` is no longer taken for a genre that no rule checks (#170)

The genre in front matter was read as the raw text after `genre:` or `type:`. A Zenn article says `type: "tech"`
(its kind of article, not a chaff genre), so the genre became `"tech"`, quotes included; no rule is meant for that
genre, and without a `chaff.yaml` the article was reported as having no findings while nothing had been checked.
Front matter now names a genre only when its value, without quotes or a trailing `# comment`, is one of the genres
`chaff genres` lists; `genre: "business/report"` still counts, and a `genre:` line wins over a `type:` line wherever
they stand. Any other value is ignored, and the genre is guessed from the path or falls back to the default, which the
header says.

### Japanese text with an emoji close after a number no longer crashes chaff (#170)

To read the unit after "３ 年", chaff reads a few characters after the space again. When those characters ended in the
middle of an emoji, the Japanese analyser was handed half of it and threw, and `chaff tree`, `chaff cite` and lint with
`--experimental` stopped with a stack trace ("期間は３ 年のうち半分は😀です。"). The analyser is now always handed
well-formed text; a half character counts as one unknown character in the same place.

### A very long line, or a Japanese text file with no blank lines, no longer stalls chaff (#170)

Three costs grew with the square of the length of the text. The Japanese analyser slows down on a run with no `、` or
`。`, so such a run is now handed to it in pieces, cut after a space where there is one; a text whose runs are short
is handed over whole, as before. The English analyser slows down on one long run of non-space characters (a hash or an
encoded blob, not a word), so a run longer than any word is left out of its reading, as a URL already is. And each
Japanese sentence looked through every token of its paragraph, which a `.txt` file with no blank lines makes one long
paragraph; a sentence now finds its own tokens directly.

### `latin-spacing` does not count the spacing inside a quotation in 「」『』 (#170)

A title or a quotation in 「」 or 『』 keeps the spacing of its source: 「AI原則実践のためのガバナンス・ガイドライン ver.
1.1」, 『絵師100人展 16』, 「…ガイドライン CXG79-2012」. The writer cannot change it, so it was wrong to report it as
the odd one out in a document that packs Latin text. A boundary with both sides inside the brackets is now left out
of the count entirely, so a quotation neither is reported nor decides which way the document usually writes. The
same place outside the brackets (「手引き」を IDで引く) is still reported, and a bracket that does not close counts as
before. This is the reading `no-doubled-joshi` already gives a quotation.

### `heading-echo` does not count a quoted variant of the heading; a ninth round of corpus kinds (#170)

A style guide or glossary entry names its term in the heading and then quotes the spellings not to use:
"## data centre" followed by `Not “datacentre”.` was reported as a sentence that repeats its heading. Text in
quotation marks (“…”, ‘…’, "…", '…', 「…」, 『…』) is a word being talked about, not the heading said again, so it
no longer counts toward the overlap unless it is the heading itself (`「利用規約への同意」へお進みください` still
counts). An apostrophe (organisation’s, don't) does not open or close a quotation. A sentence that repeats the
heading outside quotes is still reported.

The corpus adds the A to Z of GOV.UK style, the U.S. Bureau of Labor Statistics glossary, the api.data.gov developer
manual, cloud.gov's security incident response guide, a 首相官邸 speech transcript, a 環境省 national park guide,
総務省's cyber security glossary and explainer, and 国立国会図書館's service guide (committed, licence named in the
manifest), and an arXiv listing of abstracts (URL only).

### A hyphenated tag the document lists, "of [HTTP-CACHING]", names another document (#170)

A bracketed tag after a reference named another document only when it was capitals and digits ("[HTTP]"), so that a
contract's placeholder ("[BUYER-1]") is not taken for one. "Section 4.2.3 of [HTTP-CACHING]" was therefore looked up
in this document and reported by `dangling-reference`. The two are written alike; what tells them apart is whether the
document lists the tag: a line that opens with "[HTTP-CACHING]" and then ends, or leaves two spaces or a tab before
the entry, as a reference list is laid out. A hyphenated tag the document lists now names another document, after the
reference or just before it ("[HTTP-CACHING], Section 4"); one it never lists, or only opens a sentence with
("[BUYER-1] pays …"), is still looked up here. Found on draft-ietf-httpapi-ratelimit-headers-10.

### `date-order` stays silent on a list sorted by something other than its dates (#170)

A release list in board minutes, sorted by release name (`widget-1.10.4`, `widget-2.1.3`, `widget-3.0.0`, …), was read
as a schedule and one release was reported as out of order, although the list never meant to follow the dates. The
direction of a list is still taken from most of its steps, but the list is now checked only when more than half of
its dates can stay in that direction. A schedule with a slip or two keeps the rest of its dates in order and is still
checked; a list sorted by a name or a version does not, and nothing is said.

### `undefined-acronym` leaves domain names, date placeholders and a numeral after a name alone, and reads `(ON RRP)` as one acronym (#170)

Four kinds of capitals were reported as acronyms without an expansion:

- A name joined by `.` with no space: `GOV.UK`, `SAM.gov`, `README.md`, `CLAUDE.md`, `ASP.NET`. Its capitals are
  part of a domain or file name. Each part must be all capitals or all lower case (digits and `-` allowed), so a
  sentence that lost its space (`the IRS.Then`, `Mr.HAWLEY`) is not read as a name, and an acronym before a sentence
  full stop (`…by the IRS. Then`) is still counted. The same acronym outside the name (`the SAM record`) still counts.
- A date or time placeholder: one capital letter repeated where a number goes. It is a placeholder when joined by
  `/`, `:`, `-` or `.` (full-width `／` and `：` too) to another such run or to a number (`MM/DD/YYYY`, `YYYY-MM-DD`,
  `HH：MM`, `2026/MM/DD`), or when a date or time unit follows it (`令和YY年MM月DD日`, `HH時MM分`). The units are the
  new `date-time-unit` lexicon: 年, 月, 日, 時, 分 and 秒 in `@chaffjs/lang-ja`, and none in `@chaffjs/lang-en`, which
  writes its templates with separators. `AI時代`, `CI/CD` and `TCP/IP` are still acronyms: they are not one letter
  repeated.
- A Roman numeral written with I, V and X right after a capitalised word: `Senior System Engineer II`, `World War
  II`, `Leopold III`. It numbers the name. When no letter comes before the word in the sentence (`Start IV fluids`, a
  list item `1. Give IV fluids`), the capital marks the start of the sentence rather than a name, and `IV` is still
  counted; so is a numeral with C, D, L or M (`Audio CD`, `Washington DC`, `Pipeline CI`), which is more often an
  acronym, and one after a word in capitals (`AES IV`) or in lower case (`the IV line`).
- An acronym written as two or more words inside brackets: `overnight reverse repurchase agreement (ON RRP)`. Its
  letters do not match the initials of the name (`ON` is *overnight*), so it is read as expanded when its letters can
  be picked in order from the English words before the brackets, starting at the start of one of them; `ON` and
  `RRP` are then both expanded. Acronyms listed with spaces (`The regulators (SEC FINRA)`), a Japanese name (whose
  letters cannot be checked), a bracket with a lower-case word (`(see ON RRP)`) or a comma (`(EPA, FDIC)`) are not,
  and a run before brackets (`AWS KMS (Key Management Service)`) expands only the word next to them, as before.

Found on GOV.UK's pages (`GOV.UK`), a CRS report (`SAM.gov`), the FOMC minutes (`ON RRP`, `Senior System Engineer
II`), the Congressional Record (`World War II`) and e-Tax's e-mail templates (`令和YY年MM月DD日 HH：MM`). With the four
placeholders gone, the e-mail templates have fewer bare acronyms than the rule's level and are no longer reported.

### A reference wrapped before its "of [HTTP]" names the other document (#170)

A plain-text RFC is hard-wrapped at about 72 columns, so a reference into another document is often split across a
line: "…advised in Section 16.3.2\n   of [HTTP]." or "…from Section 3 of\n   [SF] to specify…". Each line was read on its own, so "Section 16.3.2" looked like a
reference into this document and `dangling-reference` reported it. The reference reader now also sees the next line,
joined by one space in place of the line break and its indentation, when it looks for the "of [DOC]" / "of RFC 9110" /
"of the Master Agreement" after a reference; the same holds for a wrapped Markdown paragraph. A reference with nothing
after the wrap, or "of this Agreement", is still looked up in this document; a blank line ends the join and a heading
does not run on into the next line; findings keep their place on the line. Found on draft-ietf-httpapi-ratelimit-headers-10.

### `doubled-word` does not count an article before "a priori" (#170)

"the a priori approach" was reported as two articles in a row. The "a" of "a priori", "a posteriori", "a fortiori",
"a la carte", "a la mode" and "a cappella" belongs to a fixed phrase that acts as one adjective, and the tagger gives no
sign of a foreign word there ("priori" is a noun to it). An article pair is no longer reported when the second word
opens a phrase from lang-en's new `fixed-phrase` word list. "the a report" and "a a priori" are still reported, and
so is any doubled article before the phrase ("the the a priori"). Japanese has no articles and no such list.

### `unqualified-superlative` does not report the name of a measured quantity (#170)

最大風速, 最高気温 and 最大値 name a quantity that is measured; they do not claim that anything is the greatest. A
superlative noun joined directly to the next noun, with no particle or space between (the parts of speech say so), is
now read as such a name when the compound ends in a noun for a measured quantity (風速, 気温, 値, 台数 ...). Those nouns
come from each language package's new `quantity-noun` word list, which the rule declares; a compound ending in any
other noun (最高品質, 最速配送, 最高精度, 最高満足度) is still a claim and still reported, as are 最大の効果 and 最も速い.
English writes a space between a superlative and its noun, so its list is empty and nothing changes there.

### `concrete-evidence-density` sees a relative link, a spelled-out count and a reference the structure tree read (#170)

The rule says a section has "no number, code or link", but it only saw a link written as `https://…`. A Markdown
link to another page of the same site (`[guide](/handbook/meetings/)`), to another section (`[results](#results)`),
to an address (`mailto:`), or a reference-style link (`[guide][g]`) is now a link too; an image is not. In English,
a spelled-out number counting a plural noun right after it (`five minutes`, `more than two days`) is now a number,
as a kanji numeral already was in Japanese; `one of`, `two-way` and `one-on-one meetings` are not. A reference,
quantity or date the structure tree read inside the section (`See Section VI`) also counts. The tree is built only
when the document would otherwise be reported. lang-en now marks a plural noun with `Number=Plur`.

### A version number that starts a sentence is not a section number (#170)

Meeting minutes and release reports list releases newest first, one per line: `3.11.0 was released on 2024-10-17.`,
`3.10.0 was released on 2024-08-13.`, or in Japanese `3.11.0 を公開しました。`. Each line was read as a numbered
section, so `numbering-gap` reported every older release as out of order. On a line of body text, a dotted number
followed by a sentence (it ends with a full stop, `。`, `?` or `!`) that starts with a lowercase word, or in Japanese
with a particle (read with the morphological analyser), is now a number inside a sentence and not a section number.
Headings, a capitalised title (`3.1 Scope`, `4.2 The Supplier shall`), a noun title (`3.1 適用範囲`) and a lowercase
title that is not a sentence (`3.1 overview`, `4.2.1.  about:blank`) are still read as sections. Found on the Apache
Software Foundation board minutes.

### The corpus adds a letter template, board and committee minutes, a government roadmap, team week notes, a minister's press conference, e-mail templates and company releases (#170)

Committed with their licence named in the manifest: an Acas letter template, a GOV.UK policy paper and a GDS blog's
week notes (OGL v3.0), and FOMC minutes (public domain, per the Federal Reserve Board's website). Kept URL only: the
Apache Software Foundation board minutes (Apache-2.0), デジタル庁's press conference summary (the reporters' questions
are theirs), e-Tax's e-mail templates (each carries an all-rights-reserved notice) and 小林製薬's releases (no licence
to redistribute).

### `agentless-passive` leaves Japanese れる/られる that is not a passive alone (#170)

Japanese れる/られる is also spontaneous, honorific and potential, and IPADIC does not say which. lang-ja now drops
`Voice=Pass` where the form alone shows it is not a passive: after a verb that reads as spontaneous
(「〜と考えられる」「〜と思われる」, the guidelines' and judgments' 「〜と解される」) unless the predicate is past, after a verb that names a relation
rather than an act (「外国人も含まれる」「対症療法に限られる」), and inside an honorific address (「参考人におかれましては」
「各学校設置者におかれては」). The verbs and the address are lexicons in `@chaffjs/lang-ja` (`spontaneous-verb`,
`stative-passive-verb`, `honorific-formula`). Real passives stay: 「方針が決定された」「予算案が承認されました」
「一定の協力が求められます」, and so do a past 「会議で考えられました」, 「〜と言われる」 and 「〜とされている」, which hide who
thought or said so, 「予算に見込まれていない」, and an honorific after
an auxiliary verb (「務めてこられた」), which has the form of a passive after one (「連れてこられた」). Found on
デジタル庁 and 厚生労働省 pages, a 文部科学省 notice, a 最高裁 judgment, a 国会 transcript and the 個人情報保護委員会
guidelines in the corpus.

### `yarn bench` plants mistakes for more rules: a preamble, stock phrasing, repeated openers and team spellings (#170)

The seeded-mistake benchmark now also plants a preamble made by leaving out the first section heading
(`preamble-length`), a closing 「いかがでしたか。」 / "Thanks for reading." on a blog post (`closing-cliche`), a
padded opening sentence after the first one (`padded-intro`), an empty 「これは非常に重要です。」 / "This is extremely
important." after the first statement of the body (`empty-intensifier`), consecutive paragraphs that all open with
「また、」 / "Also," (`repeated-conjunction`), sentences chained with "And" (`sentence-initial-conjunction-run`), and a
spelling the team has ruled out, such as 打合せ for 打ち合わせ or e-mail for email (`preferred-term`; the bench passes the
team's `prefer` as `chaff.yaml` would). The clean samples are unchanged and none of these rules reports on them.

### `undefined-acronym` does not count a reference key in square brackets (#170)

Specifications point to their references with a bracketed key: `[HPACK]`, `[RFC9110]`, `[SECURING-WEB]`,
`[POWERFUL-NEW-FEATURES]`. The key names an entry of the reference list, where the reader goes to find it, so it is not
an acronym waiting for an expansion; the capitals inside it (`MIX`, `WEB`, `NEW`, `SF`) were reported as undefined. A
bracketed single word starting with a letter is now read as a key and its capitals are not counted. The same acronym
outside the brackets is still counted, a bracket after a letter (`List[SF]`) is not read as a key, and neither is a
Markdown link (`[DRI](/url)`, `[DRI][ref]`), a reference definition (`[DRI]: /url`), an image or a bracket holding
several words (`[the FBI]`). Found on the W3C Secure Contexts specification and an IETF Internet-Draft; RFC 9457 in the
corpus loses its bracketed keys (`[TAG]`, `[WEB-LINKING]`, `[ABOUT]`, `[JSON-SCHEMA]`) from the report.

### The corpus adds GOV.UK guidance, a W3C specification, an Internet-Draft, a help-center article, an FTC guide, a Tokyo newsletter article, a university notice for students, a JMA FAQ, an incorporated administrative agency's notice and a library notice (#170)

Committed with their licence named in the manifest: GOV.UK guidance (OGL v3.0), the Nextcloud user manual (CC BY 3.0),
FTC consumer advice (public domain), 気象庁 and 国立国会図書館 (PDL1.0), 統計センター (政府標準利用規約 2.0). Kept URL
only: the W3C specification (a notice-bearing permissive licence), the Internet-Draft (IETF Trust), 広報東京都 and the
University of Tokyo's utelecon (no licence to redistribute).

### `ngram-repetition` no longer reports a repeated name as phrasing (#170)

A document repeats the names of what it is about (`the NSF Proposal & Award Policies & Procedures Guide (PAPPG)`, `the
Learning & Development team`, `the Location Object`), and the tagger sometimes reads a capitalised word inside such a
name as a verb (`Guide`, `Learning`, `Object`), which made the name count as phrasing. In English, a capitalised word
after the first word of the sentence, next to another such word (`&` and brackets in between are fine), is now read as
part of a name, not as a predicate. A verb cut by the edge of the repeated window (`ed in the NSF Propos`, `ed by
Applicable Law`) no longer counts either when everything else the window holds is a name or a function word: only the
verb's ending repeats, and the verb itself differs each time (`contained in`, `identified in`; `prohibited by`, `required
by`). A whole verb still counts (`use the Cloud Service`, `Select Save (if applicable)`), and so does a cut verb next to an
ordinary word (`the same participant described`). Found on NSF's REU solicitation, a GitLab job description, RFC 3693 and
Common Paper's cloud service agreement.

### The corpus HTML converter keeps a `<pre>` block's lines, and fences code (#170)

A `<pre>` block became one paragraph, its lines run together: the Zen of Python in PEP 20, a poem of short lines,
was reported as one paragraph far over `max-paragraph-length`, and a JSON example in a Chrome blog post was read as
a long sentence. A `<pre>` is now read by its markup. One holding a single `<code>` element, or whose own class or
that of the elements wrapping it directly names a language (`language-json`, `lang-sh`, Sphinx's
`highlight-pycon`), is code and becomes a fenced code block with its lines and indentation, which chaff does not read
as prose; the fence is longer than any run of backticks inside. Any other `<pre>` (a poem, an address, a plain-text
notice, or one marked `highlight-text`, `language-none` and the like) keeps its lines, each one a paragraph. A `<pre>`
inside a heading stays that heading's text, and one inside dropped chrome goes with it. The Congressional Record
converter, which reads its page's `<pre>` by indentation, is unchanged.

### English: a capital `(A)` under a roman `(i)`, and a label alone on its line, as US regulations number (#170)

A US regulation goes down `(a)`, `(1)`, `(i)`, `(A)`, and below `(A)` numbers again with `(1)` or `(i)`. lang-en did
not read `(A)` at all, so the `(1)`, `(2)` under a `(C)` were taken for the paragraphs beside `(4)`: the next `(6)` was
reported as following `(2)`, and `(3)` as following `(3)`. A capital letter is now an item when it opens right under a
roman item with `(A)`, or continues an open capital; a first `(1)` or `(i)` right under a capital, and a first `(A)`
right under a roman item, open a level below it. `(I)` first under a roman item is a capital roman numeral, as in the
US Code's subclauses, and `(II)` continues it; after an open `(H)` it is the letter I. A capital `(A)` anywhere else —
the recitals of a contract, a list under a numbered paragraph — is text, as before.

A label with nothing after it on its line — the eCFR writes `(5)` alone and starts its text with `(i)` on the next
line — is now an item when it is the next number of an open list (`(5)` after `(4)`), so `§ 310.4(a)(5)(i)` resolves.
A lone `(1)`, or a label that repeats or skips a number, stays text. Found on 16 CFR Part 310 in the corpus.

A reference now reaches these levels: `§ 310.4(b)(1)(iii)(B)` points at `(B)`, and `(a)(1)(i)(A)(1)` is read to its
end. A capital part is read only after a roman one, as the tree reads it; `section 5(A)` still points at section 5. A
dotted number in a list of references (`§§ 310.4(b) and 310.5`) is no longer read as its head (`310`), which was
reported as missing.

### `undefined-acronym` accepts a name and an acronym joined by a colon in brackets (#170)

Japanese guidelines and white papers expand an acronym as `（single nucleotide polymorphism：SNP）` or
`（Information-technology Promotion Agency：IPA）`: the name, a colon (full-width or half-width), then the acronym as the
last item in the brackets. This form now counts as spelled out when the initials of the name are exactly the acronym,
and so does the other order, `(SNP: single nucleotide polymorphism)`, where the colon is one more separator after the
acronym as the first item. The initials are those of the capitalised words (`Data Retention and Reuse Act`) or, for a
name written in lower case, of every word (`single nucleotide polymorphism`); the second reading also applies to the
existing forms with `;`, `,` or `、`. A name containing a separator is a list and is not read (`(EPA, FDIC: GSA)`,
`(Legal, Finance: LF)`), and neither is an example marker (`（例：AWS）`) or a Japanese name, whose initials cannot be
checked. Found on 個人情報保護委員会's guidelines (SNP, STR).

### `latin-spacing` reads a number joined by full-width hyphens as a code, like one joined by `-` (#170)

A Japanese circular (通達) numbers each provision at the head of a line with full-width hyphens: `5－1－1 法第2条…`.
Only the half-width `-` joined the groups of a code, so the space after `5－1－1` was counted as a writer who spaces
after a number, and every provision of the 消費税法基本通達 was reported against the document's usual touching style.
The full-width hyphen `－`, the hyphens `‐` and `‑`, and the minus sign `−` now join digits wherever `-` does: three or
more groups are a code and are not counted, a postal code or telephone number with a group starting with 0 is a name,
and an address number after a ward or town may use them. A range of two groups (`3－5 日`) is still counted. The long
vowel mark `ー` and the dashes (`–`, `—`) do not join digits.

### `doubled-word` accepts the spoken reduplications of the Diet minutes (#170)

Three repeats in a committee's minutes were reported as slips. 「段階段階のところを」 means "at each stage", like
「場面場面で」: 段階 joins the nouns that double to mean "each" (`distributive-noun`), so a particle must still follow
(「段階段階を踏む」 is reported). 「繰り返し繰り返し来る」 repeats a verb as an adverb, which the analyser reads as two
verbs, the same as 「見る見る」: it joins the `doubled-word` list. 「労働者ががんがんじゃなくて」 is the adverb がんがん, which
the analyser reads as the noun がん twice only because of the が before it. `@chaffjs/lang-ja` now reads two adjacent
equal content words again as one string, and marks the second `Echo=Rdp` when the analyser reads that string as a
single adverb. Function words are not read again, since the slip 「行ったたので」 would read as the adverb たた. Minutes
keep the rule: every repeat found there is explained by the words, and a transcript can still carry a real slip.

### `doubled-word` reads 「法法第64条」 as the name of a statute (#170)

Tax circulars abbreviate 法人税法 as 法法 (beside 所法, 消法, 措法), and the analyser splits it into 法 + 法, which
`doubled-word` reported as a slip. The structure reader already names the document a reference cites (「法法第64条の2」
cites 法法). A doubled word is now left alone when the two words are the whole of that name and the second is a
one-character document-kind word (`document-kind`: 法, 令): the name is an abbreviation, a head character and the kind.
No abbreviation is listed. 「法法の規定」 with no address after it, a doubled word that is not a kind word
(「民法民法第709条」), a two-character kind word (「規則規則第3条」), a doubling inside a longer name
(「就業規則規則第3条」) and a doubled word before an address that names no document (「資料資料第3条」) are still reported.
Found on 国税庁's 消費税法基本通達.

### The corpus HTML converter drops buttons and a heading's link to itself, and keeps a heading that is a link (#170)

A `<button>` is a control, not prose: its label (`Close`, `Share`, `Cite this publication`, `See All Comments`) no
longer becomes a line of the document. A button inside a heading stays, since that is how an accordion draws its
section's title. An element with the `hidden` attribute is not shown and goes too (a bookmark tooltip inside a
blog post's `<h1>`), except `hidden="until-found"`, which the browser opens when its text is searched for; `aria-hidden`
and a class named `hidden` are unchanged. A link to the heading's own section — its target is the heading, something
inside it, or an element enclosing it with no other heading opening in between — goes when it stands just after the
heading (`Copy link to Context`), or inside it as a mark without words (`Scope ¶`). Linked words inside a heading are
its title and stay: a heading is never navigation, so a Python PEP's section headings, each a link back to the table
of contents, and the National Weather Service's expandable headings are no longer dropped. Found on the OECD's
report, a Chrome for Developers post, GSA's and the Library of Congress's pages and the PEPs.

The corpus adds PEP 20, The Zen of Python (placed in the public domain, as the document states), to show a PEP's
section headings read. Its aphorisms, set in a `<pre>` block, still run together as one paragraph, since the converter
reads a `<pre>` as prose.

### An English `(i)` right under `(1)` is a roman numeral, as US regulations number (a)(1)(i) (#170)

A US regulation goes down `(a)`, `(1)`, `(i)`. lang-en read an `(i)` as roman only right under a lettered item, so the
`(i)` under a `(1)` became the letter i beside `(a)`: its `(ii)`, `(iii)` hung under it, the next `(b)` was reported as
following `(i)`, and every reference such as `§ 310.3(a)(1)(i)` pointed at an address the tree did not have. An `(i)`,
`(v)` or `(x)` right under `(1)` is now roman, as it is under `(a)`. The letter i after an open `(h)` stays a letter,
also when a `(1)` is open under the `(h)`. An open item now keeps the reading it was given (its position in the
sequence), instead of being read again from the item above it. Found on 16 CFR Part 310 in the corpus.

### `undefined-acronym` reads a hyphenated acronym as one word, and knows Q&A, R&D and M&A (#170)

Acronyms joined by a hyphen (`RT-PCR`, `CA-FATC`, `USDA-OCFO`) are now one acronym, as acronyms joined by `&`
already were. Split, `RT` was reported as an acronym of its own, and an expanded compound — "Financial and
Administrative Terms and Conditions (CA-FATC)" — left both halves reported. A compound is explained when it is expanded
as written, or when every part is common or expanded elsewhere (`US-EU`); otherwise the compound is reported. A hyphen
next to a lower-case word (`SRE-led`) or a single capital (`T-SQL`) does not join, and a compound with a digit
(`COVID-19`, `SARS-CoV-2`) is still an identifier. An expansion in square brackets or after a separator now matches
the initials of a compound too.

A pair of capitalised words is shouting, not two acronyms, when one of them is longer than an acronym can be
(`BILLING CODE 3510-13-P`); three or more such words already were. Only the pair itself is left out, so an acronym
after it (`NEW GUIDELINES: SRE`) is still read, and a pair of short capitalised words (`AWS KMS`, `NIST SP`) is still
read as two acronyms.

`common-acronym` (Japanese and English) has `Q&A`, `R&D` and `M&A`, which business documents use without expansion.
Other `&` acronyms (`S&OP`, `F&A`) are still reported unless expanded.

### Japanese: a counter after a number does not start a run of kanji (#170)

`max-kanji-continuous` counted the counter of a number written in digits as the first kanji of the compound that
follows it: `平成2年3月2日日本弁護士連合会臨時総会決議` was reported as `日日本弁護士連合会臨時総会決議`, starting in the
middle of the date. The digits show where the counter belongs, so the reader does not have to find that boundary. A
counter (`NounType=Class`) directly after a number, or after a number and one space (`2 日`), is no longer part of the
run it opens (`2日`, `第76回`, `24時間`, `2026年度`); the run and the word shown start after it. A number written in
kanji is itself part of the run (`第三回情報処理推進機構`) and is counted as before, and a word the analyser does not read
as a counter (`2021会計年度`) stays in the run. Whether a run is an address or one name is decided on what follows the
counter (`1日日本銀行` is the name `日本銀行`). A run that appears twice in one sentence is now read at each of its
places, not both at the first one; to keep those places, a masked statute address is blanked to its own length rather
than to one space. Found on a judgment of 最高裁判所 and several government pages.

### The corpus's converters drop a heading drawn as an image and keep the words a layout template wraps (#170)

An HTML heading that holds only images — a site logo, a section banner, a photo placed in an `<h2>` — left an empty
`#` line. The converter keeps no image's alt text in prose, and such a heading now goes whole the same way, unless the
images' alt text is the page's own `<title>`: a title set as a picture keeps its words as the heading. A heading with
any text beside the image is unchanged. Found on 国土地理院's and 国土交通省's pages (a logo and a banner above the
real title) and an Inside GOV.UK post (a picture in an `<h2>`).

A Wikisource page now keeps the text its layout templates wrap: `{{center}}` (and `{{c}}`), `{{block center}}` (and
`{{bc}}`), `{{right}}`, `{{left}}` and `{{quote}}` as paragraphs of their own, the way the page sets them apart from
the text beside them (inline on a heading or list line, which a break would cut), and `{{larger}}`, `{{smaller}}` and
`{{resize}}` inline. Only the words stay: a second value is an offset or a size (the text of `{{resize}}` when it has
two), and a quotation's author and source are left out because the wikis number them differently. An older judgment centres its 主文 and 理由 with `{{center}}` and sets the
judges' names with `{{right}}`; both were dropped, and so was the colloquy quoted in Gideon v. Wainwright. A centred
line stays a line of text, not a heading. The corpus adds a 最高裁判所 judgment of 1982 written this way (not subject
to copyright under 著作権法第13条第3号).

### The corpus has parliamentary minutes, regulations, guidelines, design proposals and an international report (#170)

A debate from the US Congressional Record (public domain), a committee meeting of the 参議院 from the 国会会議録検索
システム API (URL only: each speech's copyright is its speaker's), a part of the eCFR pinned to a date (public
domain), a chapter of 消費税法基本通達 and the 個人情報保護委員会 guideline 通則編 (a 通達 and a 告示, not subject to
copyright under 著作権法第13条第2号), an Ethereum Improvement Proposal (CC0), an architecture decision record of the
Federal Audit Clearinghouse (CC0) and one of GOV.UK (MIT, URL only), a Chrome for Developers blog post in English and in
Google's AI translation into Japanese (URL only: the prose is CC BY 4.0 but the code samples are Apache-2.0), and the executive summary of an OECD report (CC BY 4.0). Two new
corpus formats read what the HTML converter cannot: `kokkai` turns the API's JSON into the meeting's speeches in
order, dropping the roster of members present; `congressional-record` reads the Record's `<pre>` page, where only
indentation marks a title, a paragraph, quoted matter or the names of a roll call, and joins a paragraph that a page
marker (`[[Page S2257]]`) splits. The UK Hansard and the OECD's own pages refuse automated requests, and Python PEPs
lose their section headings in the HTML converter, so none of them is in the corpus yet.

### Japanese: a 条 reference in a document with no 条 is not looked up there (#170)

A guideline or a 通達 numbers its own parts with headings (`## 1 目的`, `## 2 定義`) and cites the statute it
explains by article (`法第17条`, `規則第18条第4項`). `dangling-reference` looked such references up in the guideline
itself and reported every one whose number the headings did not reach, and silently matched the others to the
wrong heading. A Japanese article reference now names the unit it counts in (`:unitWord "条"` in `chaff tree`), and
it is not looked up in a document none of whose articles is written with that unit. A document that has 第N条
articles is checked as before, and English references, which name no unit word, are unchanged.

### English: a surname in capitals after an honorific is not an acronym (#170)

A transcript prints the speaker's surname in capitals (`Mr. HAWLEY.`, `Mrs. CAPITO.`, `Mr BLAKE`), and
`undefined-acronym` counted each one as an acronym without an expansion. A word in capitals right after an honorific
from the new `honorific` lexicon (Mr., Mrs., Ms., Dr., Miss, Madam, with or without the full stop) is now read as a
name. The honorific is matched as written, so `MR. HAWLEY` and an acronym elsewhere in the sentence still count.

### English: a page title is not compared with the section headings (#170)

`title-case-consistency` reported a Title Case page title over sentence-case section headings (CDC's
`# Carbon Monoxide Poisoning Basics` over `## What it is`), a common and consistent house style: the title is a name.
When the first heading is the document's only top-level heading, it is now left out of the comparison and never
reported. It still decides an even split among the section headings, where the style the author chose for the title is
the likelier house style. A document with several top-level headings has no title in this sense (the first may be a
chapter), so all of its headings are compared as before; real inconsistencies among section headings are reported as
before.

### Japanese: a line break inside a Markdown paragraph no longer splits a word (#170)

A judgment copied from its PDF, or a paragraph wrapped by hand, has line breaks in the middle of a sentence. Markdown
shows such a paragraph as one line, and a line break between two full-width characters shows as nothing at all (the
rule browsers follow), but chaff passed it to the morphological analyser, which read it as a word boundary: 「に関\nする」
became two words, a 「の」 chain continuing onto the next line was cut there (`no-doubled-joshi`), and the excerpt of a
long sentence showed 「関 する」. chaff now removes such a line break before the analysis when the line clearly continues: the analyser finds a
word across it, or the line ends in a particle, a conjunction or a comma. Every word and finding is mapped back to the
source, so line, column and offset still point at the text as written. A line that ends in a noun or a bracket keeps its
break, because it may be a numbered heading (「2.1 注文の登録」) or one item of an address or signature written one per
line, which Markdown also runs together; `max-kanji-continuous` joins only a line break inside a word. A line break next
to a Latin letter or a digit, a hard line break (two spaces or a backslash), a blank line, a full-width indent and a line
break next to inline code stay as they were, and so does a plain-text document, whose lines are shown as they are (a
statute puts one item on each line).

### Japanese: a long run of kanji that is one proper name is not reported (#170)

`max-kanji-continuous` no longer reports a run of kanji that is one name, since the writer cannot change a name: a
word the dictionary reads as a single proper noun (新東京国際空港公団, 動力炉核燃料開発事業団) or a person's family and
given name (田中太郎). The Japanese adapter now tells persons and organisations apart the way it already told places:
IPADIC's 固有名詞,人名 becomes UD `NameType=Sur` (family name), `Giv` (given name) or `Prs`, and 固有名詞,組織 becomes
`NameType=Com`. A proper noun followed by common nouns (武蔵野美術大学造形構想学部, 新東京国際空港公団総務部) is still
reported, as is a run of names (田中一郎山田花子佐藤次郎): both are the way unreadable compounds are built. Most official
names are not in the dictionary as proper nouns: kuromoji splits 個人情報保護委員会 and 日本経済団体連合会 into common
nouns, and they stay reported. No finding in the corpus changes.

### English: a curly or single closing quotation mark stays with its sentence (#170)

After a question or exclamation mark, the sentence splitter ended the sentence before a curly closing quotation mark
(`“Is it done?” Nobody answered.`, `‘…?’`) or a straight single one (`'What if?'`), so the next sentence began with
`”`. That stray mark was counted as a word by `max-sentence-length`, a quoted question on its own became a sentence of
one mark, which made a section look longer to `concrete-evidence-density`, and a quotation in the middle of a sentence
(`the room “How do we grade?”, which met twice`) split the sentence in two. A closing quotation mark (or bracket) that
opens a sentence directly after a full stop, question or exclamation mark now goes back to the end of that sentence.
When a space and a capital letter follow, the two stay separate sentences; when nothing follows, the quotation ends
the paragraph; when lower case, a number or punctuation follows, the quotation was mid-sentence and the two are one
sentence, as with straight double quotes. Opening marks (`“`, `‘`) and a word-initial apostrophe (`’Tis`, `’90s`) are
never moved. Found on 18F's handbook, an arXiv workshop report, a Federal Register notice, a Library of Congress blog
post and GitLab's handbook.

### The corpus has patent specifications and court decisions (#170)

A US patent (the sealed crustless sandwich, public domain), a Japanese published patent application (特開, URL only:
the applicant holds its copyright), a US Supreme Court opinion (Gideon v. Wainwright) and two judgments of 最高裁判所
(not subject to copyright under 著作権法第13条第3号), one of them hard-wrapped at a fixed width the way a judgment
copied from its PDF is. Patents come from Google Patents as archived by the Internet Archive; a new corpus format,
`google-patents`, keeps only the abstract, the description and the claims and drops Google's metadata, citation and
family tables. Opinions and judgments come from Wikisource at a pinned revision; the wikitext converter now also drops
links in the Japanese names of the file and category namespaces (`[[カテゴリ:日本の判例]]`, `ファイル:`, `画像:`,
`メディア:`). The courts' own sites publish full judgments only as PDF, which the corpus cannot convert.

### English: a sentence that closes inside a quotation ends there (#170)

American usage puts the full stop inside the closing quotation mark (`…to a "fair trial." Plainly, the rule…`), and
the sentence splitter did not end a sentence there: the next sentence was read as part of it. `max-sentence-length`
reported the two as one long sentence, `max-paragraph-length` counted too few sentences, and a passive with its actor
in the following sentence was read as having one. A full stop, question or exclamation mark directly before a closing
quotation mark now ends the sentence when a space and a capital letter (after an opening bracket or quotation mark, if
any) follow. It does not when the word before the full stop is an abbreviation or initials (`the "U.S." Army`,
`"Dr." Smith`, `"J."`), when a bracket is still open, or when the next word is lower case or a number
(`"Is it right?" asked the clerk`, `"no." 316 U.S. at 462`). Found on a Supreme Court opinion, CRS reports, an NSF
solicitation and GitLab's handbook.

### The corpus HTML converter drops more of a site header and footer by their shape (#170)

Three shapes before the page's `<h1>` now count as a menu for the site-header rule, so the innermost block holding
one, with no sentence beside it, goes whole: a definition list whose definition is a breadcrumb trail (`現在位置`:
`トップ > 教育 > …`), a list whose items hold no words (a text-size switch drawn as images, with its label
`文字サイズ変更`), and a block of links and nothing else, even a single one (`English`, `サイトマップ`). A trail with
only one link, a definition beside prose, a list with words, an empty list, a link with words or a sentence beside
it, a card, and any of these after the title are kept.

A copyright notice closing the page no longer needs a year when it opens with the © sign or `Copyright ©` /
`Copyright (c)` (`Copyright © Ministry of Health, Labour and Welfare, All Right reserved.`); `(c)` alone opens an
enumerated paragraph and `Copyright` alone a sentence, so neither counts without a year. An `<address>` whose nearest
enclosing block holds nothing else but copyright notices, with nothing but them after it, is the site's contact line
and goes with them. An address beside a label or any other text (`Send comments to:`), outside any block, with
anything else after it, or with nothing after it, is kept.

Found on 文部科学省's, 国土地理院's and 厚生労働省's pages. NWS's `Safety` / `National Program` beside the title is
left as it is: two short paragraphs without links before the `<h1>`, the same shape as a press release's dateline or
a notice's agency and docket number, set apart only by its class name.

### `no-doubled-joshi` does not count particles inside a quoted title (#170)

A title quoted in 「」 is the name of something, not the writer's phrasing: 「食品中のウイルスの制御のための食品衛生一般原則の適用
に関するガイドライン」 was reported for its chain of の, which the writer cannot rephrase without misquoting it. A quotation
in 「」 or 『』 is now read as one noun: the particles inside it are not counted, and the chain around it goes on through it,
so 「弊社の「新製品」の販売の計画」 is reported where the brackets used to break it. A chain outside a short quotation
(「「2 ページ表示」での各ページのサイズの揃え方の設定」) is still reported, a comma after the quotation still breaks the chain,
and an unclosed bracket quotes nothing. Found on 厚生労働省's Q&A on norovirus.

### `latin-spacing` does not count the space after a postal code or an address number (#170)

The space in 「〒100-8916 東京都千代田区」 was counted as a space between a number and Japanese, because only a code with a
part starting with 0 (〒102-0094) was read as a code. The 〒 mark now marks the number after it as a label, as ※ and 「
already did. A hyphenated number right after a place that has come down below the prefecture to a city, ward or town
(「千代田区紀尾井町1-3 東京ガーデンテラス」) is an address number, not a range, and is not counted either; the prefecture units
come from the `prefecture-unit` list. A range stays a quantity: after a region or a prefecture alone (「北海道2-3 営業日」
「東京都2-3 営業日」), after no place at all (「3-5 営業日」), with no hyphen (「千代田区23 番」), or with a counter after it
(「1-3 日」). Found on 厚生労働省's call for public
comment and デジタル庁's privacy policy.

### `doubled-word` accepts 「早め早め」 (#170)

「早め早めの避難行動を心がけてください」 repeats 早め for emphasis, but the analyser reads 早め as an ordinary noun, the
same as 資料 in the slip 「資料資料」, so neither the part of speech nor the particle after it tells the two apart. 「早め早め」
joins 「毎日毎日」 and 「一つ一つ」 in the Japanese list of repeats that are not slips; three in a row (「早め早め早め」) is still
reported. No other repeated form in the corpus is reported, and the common ones need no entry: 「ゆっくりゆっくり」 is an
adverb and 「少しずつ少しずつ」 is not two adjacent words. Found on 気象庁's page on emergency warnings.

## 0.14.0 — 2026-09-29

Japanese read more closely by morphology: 「3つ」「三つ」 are a number and a counter, a line opening with 「1.5 万人」 is a
quantity rather than a section, and lang-ja now carries each word's reading, so 「下さい」 and 「ください」 are the same
polite ending. `no-mixed-desumasu` judges a run of numbered paragraphs on its own, `undefined-acronym` reads a Roman
numeral after Part or Section as a number and 「といいます」 as a definition, and `preamble-length` counts only paragraphs
with a sentence in them. The corpus gains a fourth round of kinds — health, weather, education, transport and
public-comment documents — its converters drop more page chrome by structure, and a weekly run now compares the
documents kept only as URLs.

📦 [`chaffjs@0.14.0`](https://www.npmjs.com/package/chaffjs/v/0.14.0) ·
[`@chaffjs/lang-ja@0.13.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.13.0) ·
[`@chaffjs/lang-en@0.12.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.12.0)

### The corpus HTML converter drops a site header that has no landmark (#170)

A page without `<main>`, `role="main"` or a sole `<article>` was read whole, and its site header survived the menus
inside it: the tagline beside the menu and the labels of the text-size and contact boxes. The innermost block (`div`,
`section`, `header` or `dl`) that closes before the page's `<h1>` opens and holds a menu, with nothing but labels
beside it, now goes whole. A menu is a list the navigation rule already drops, or a definition list whose every
definition is only links (`文字サイズの変更`: `標準` `大`). A block before the title without a menu, such as a notice's
agency and docket number, is kept, and so is text sharing an outer block with a menu block, a block where a sentence
stands beside the menu (`Comments are due by May 1.`), one that contains the title and one that comes after it. Found
on 厚生労働省's call for public comment. The Federal Register's "Document Headings" help box is left as it is: it sits
beside the agency and docket number and differs from them only by its class names and wording.

### `undefined-acronym` reads a Roman numeral after Part or Section as a number, and a polite 「といいます」 as a definition (#170)

A Roman numeral written in its proper form (I to MMMM) right after the name of a division of a document — `Part II`,
`Section VIII`, `Title IV`, `Chapter XI`, `Appendix III`, or the name in capitals (`PART II`) — is the division's
number, not an acronym. The names come from a new word list in each language package, `numbered-division`, which the
rule declares. Acronyms that are also Roman numerals (CD, CI, DC, MD, CV, MIX, IV) are still reported anywhere else,
and so are a malformed numeral (`Section IIII`), a numeral glued to more letters (`Section CIA`) and a lowercase name
in running text (`part II`). A plural name or a list of numerals (`Chapters II and III`) is not read yet. Found on
NSF's REU solicitation and an arXiv workshop report.

An acronym defined with the verb conjugated — `（以下、「GSS」といいます。）`, `と呼びます`, `と称します`, `といいました` —
now counts as defined, as `という` did. The last verb is matched by its base form from morphological analysis, so the
rule now uses part of speech when it can; without it only the forms in `definition-verb` are read. `definition-verb`
gains `と言う` and `と称す`, the base forms the analyser gives 言います and 称します. Found on デジタル庁's notice of the
GSS incident.

### Japanese: 「3つ」「三つ」「２つ」 are a number and a counter (#170)

IPADIC reads the つ after an Arabic numeral as the classical perfective auxiliary (the つ of 行きつ戻りつ) and 「三つ」
「２つ」 as one ordinary noun, so a count written with つ was neither a quantity in the structure tree nor a number and a
counter in the tokens. lang-ja now reads both as a numeral (`NumType=Card`) and the counter つ (`NounType=Class`),
the same way it reads 「三人」. The perfective つ after a verb, 「三つ巴」 and the kana 「ひとつ」 are unchanged. A count
followed by 目 or め (「3つ目」「2回目」「1 行目」「二日目」「一つめ」「3つめ」) is a position, not an amount, and is no longer a quantity, like
「第3条」.
What moves: a sentence ending in a count (「理由は3つ。」) is a noun ending for `taigen-dome-in-prose` rather than a
plain-style predicate for `no-mixed-desumasu`, and a heading that opens with a count (「## 4 つで足りないとき」) is no
longer read as numbered article 4, which also removes the `dangling-reference` that reading caused.

### `no-mixed-desumasu` reads 「〜下さい」 as polite, like 「〜ください」 (#170)

A polite request written with the kanji 下さい (「ご意見をお寄せ下さい。」) was read as plain: the analyser gives its
dictionary form as 下さる, not くださる, so it matched neither the written form nor the dictionary form in the polite word
list, and a です・ます list of such requests was reported. lang-ja tokens now carry the analyser's reading, and a word is
polite when its reading and part of speech are those of a one-word entry in the list: 下さい and ください are both
クダサイ. 「来て下さる。」 (クダサル) stays plain, and a noun or a word read the same way with another part of speech does not
match. 頂きます, 致します and 御座います needed no change: their ます already makes them polite. A document that wrote
下さい throughout may now have its real plain sentences reported, where the 下さい sentences had hidden them among a
larger plain count. Found on 厚生労働省's call for public comment.

### A weekly run compares the documents kept as URLs (#170)

A scheduled workflow (`chaff corpus (URL-only documents)`) fetches every document the corpus keeps only as a URL and
compares it with `corpus/expected.txt`, which pull requests cannot do. A changed result opens an issue, or comments on the
open one, with the changed lines; a document that cannot be fetched is skipped and named in a warning.

### `no-mixed-desumasu` judges a run of numbered paragraphs on its own, like a list (#170)

A procedure guide states the conditions of a rule as paragraphs that open with a number, `（1）…であること。`
`（2）…を受けていること。`, in plain form inside です・ます prose: the same convention as a bulleted list, written without
list markup. Paragraphs that open with a line the language package reads as a numbered item, separated only by blank
lines and holding at least two numbered lines, are now judged against each other and not against the prose, as a list
is. A number followed at once by a particle (`（1）の金額は…`) points at an item and opens prose, not an enumeration. A
mix inside such a run is still reported. A single numbered paragraph, or one cut off from the next by prose or a
heading, is still judged with the prose, and so is a numbered paragraph inside an article, where it may be one of the
article's own paragraphs. Found on 国税庁's タックスアンサー.

### `no-nakaguro-parallel` does not count a 「・」 that opens a line (#170)

Japanese notices often write a list with 「・」 as the bullet, one item per line (`・ 水分を補給すること`). When the
items end without 。, the whole list reads as one sentence, and each bullet was counted as a middle dot joining items.
A 「・」 at the start of a line or a sentence, after nothing but spaces, is now read as a bullet and not counted; middle
dots inside an item (`通気性・透湿性`) still count. Found on 文部科学省's notice to schools.

### `duplicate-definition` does not read a heading as a definition (#170)

A heading such as `## 「特別警報」とは` names the term its section goes on to define; it is not the definition. It was
recorded as one, so the body's `「特別警報」とは、…` became a second definition. Definitions are no longer read from
heading lines, in either language; references and quantities in a heading still are. Found on 気象庁's explanation of
special warnings.

### The corpus has a fourth round of document kinds (#170)

Health and safety information (a 厚生労働省 Q&A, CDC), weather and disaster guidance (気象庁, the National Weather
Service, Ready.gov), a notice to schools (文部科学省), a transport press release (国土交通省), calls for public comment
(厚生労働省, a NIST request for information in the Federal Register), a course syllabus (MIT OpenCourseWare, URL
only) and a library newsletter (Library of Congress, URL only). The URL-only agenda of TC39 had not been re-run since
`preamble-length` stopped counting paragraphs without a sentence; its expected line now matches what chaff says.

### `preamble-length` counts only paragraphs with a sentence in them (#170)

A paragraph before the first subheading in which no sentence closes with a full stop, question or exclamation mark is
a label, not a preamble the reader has to get through: a category tag under a press release's date, the names and
affiliations on a report's title page, a template directive or a link to the next page. Those are no longer counted,
the same way date stamps are not. A paragraph with one closed sentence counts as before. Found on 経済産業省's press
releases, an arXiv workshop report and the 18F handbook.

### The corpus HTML converter drops more page chrome by structure (#170)

A link that runs a script instead of going anywhere (`href="javascript:…"`, a print button) is dropped when it stands
alone on its line, and keeps its text inside a sentence. A list above the page's `<h1>` of two or more link-only items
ending in that title is a breadcrumb and is dropped; the same list below the title is kept. A page with neither
`<main>` nor `role="main"` but exactly one outermost `<article>`, and no `<h1>` outside it, is read from that article,
which leaves out a site banner, a header and a licence box around it.

### `latin-spacing` does not count the number of a note in a numbered run of notes (#170)

A white paper lists its notes one per line, each opening with its number and a space (`9 首相にそっくりの…`,
`10 日本経済新聞…`, `11 …`). The space is the note's layout, not a choice between `3 回` and `3回`. A number that
opens a line is now read as a note number when the nearest line before or after that also opens with a number carries
the number one less or one more, unless a word bound to numbers follows it, as for any label (`1 回目`, `2 回目` still count); a conjunction does
not bind a note number (`31 ただし、…`). A number opening a line on its own
(`223 言語に対応`) still counts, as before. Found on 総務省's 情報通信白書 chapters.

### A line that opens with `1.5 万人` or `2.1 億円` is a quantity, not a section (#170)

The Japanese structure reader took a decimal number followed by 万 or 億 at the start of a line for a dotted section
number, so `1.5 万人が参加した。` became section 1.5 headed `万人が参加した。`, could open a false `numbering-gap`,
and its quantity was read as 1万人. The number and the magnitude word are now read as one quantity (15000人), also
without a unit (`1.5 万を超える`). Words that only begin with the character (`万葉集`, `万全`, `万博`, `億劫`), `万一`,
and the words the dictionary splits into a magnitude and a counter (`万葉の世界`, `万年筆`, listed in lang-ja's
`not-magnitude` word list) are not magnitudes, and real sections (`1.5 適用範囲`, `2.1 注文の登録`) stay sections. 兆 and
千 are not read this way yet.

## 0.13.0 — 2026-09-29

Guarded against regressions: CI now compares the committed corpus (statutes included) and the bench on every pull
request, so a change in what chaff says about an existing document fails the build unless it is accepted on purpose. The
corpus gains a third round of kinds — incident reports, research articles, solicitations, press releases, correction
notices, procedure guides, recruitment and sightseeing notices, changelogs — and its converters keep the words a ruby or
a template carried. Fewer false positives in `no-mixed-desumasu` (noun endings, lists judged on their own),
`latin-spacing` (numbers that are names or codes, `Phase 1 は`, masked markup), `max-kanji-continuous` (addresses whose
town the dictionary splits) and `undefined-acronym` (notes after an acronym in brackets). `undefined-acronym`'s notation
words moved into word lists, and every list a rule reads is declared.

📦 [`chaffjs@0.13.0`](https://www.npmjs.com/package/chaffjs/v/0.13.0) ·
[`@chaffjs/lang-ja@0.12.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.12.0) ·
[`@chaffjs/lang-en@0.11.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.11.0)

### `yarn bench`'s Japanese design sample plants a dropped gloss the rule is meant to catch (#170)

The dropped-gloss plant in the Japanese design sample left one acronym without an expansion besides the planted one
(SAML), below `undefined-acronym`'s `normal` limit, so the miss was the limit working as designed (at `strict` the
rule reports the planted SLA). The English twin reached the limit through "HR system", which the Japanese sample had
translated as 人事システム. The Japanese sample now says HRシステム like its twin, and the plant is found; the clean
sample still gets no finding.

### `latin-spacing` does not count the space after a number written as a label or an identifier (#170)

The space in `「3.1 リサーチの原則」`, `※1 特定の条件`, `2.1 注文の登録` at the head of a line, or after a code with a
part starting with 0 (a postal code `〒102-0094 東京都`, a two-part phone number) separates a label from its title or
from the next item; it is not the choice between `3 回` and `3回`. Those numbers are no longer counted on
either side. A number followed by a counter, a numeral or a particle is still counted wherever it stands (`「10 回」`,
`3-5 日`, `2.1 で`), and so is a number without levels at the head of a line (`223 言語`), which usually counts things,
and so is a number of two hyphen-joined parts without a leading zero (`3-5 営業日`, `1-3`), which may be a range.
The Japanese adapter now reads a counter written after a number and one space (`10 回`, `3 日`, `26.7 万行`) as a
counter, as it does when the two touch; before, the analyser read `日` there as the place name Japan. Found on
デジタル庁's council minutes and 紀美野町's notices.

### The corpus has a third round of document kinds (#170)

Incident reports (Inside GOV.UK, デジタル庁), a research-news article (NIH), a workshop report from arXiv, a funding
solicitation (NSF), changelogs (cloud.gov, NeeView), ministry press releases and a correction notice (経済産業省), a tax
procedure guide (国税庁), a staff recruitment notice and a sightseeing notice (紀美野町).

### `max-kanji-continuous` recognises an address whose town name the dictionary splits (#170)

A municipality the dictionary does not know is split by morphological analysis: 紀美野町 into a personal name and a
place name, 南伊勢町 into a common noun and a place name, 北海道虻田郡 into two place names. Such an address was
reported as a long compound. A single piece between a unit and the next unit (郡 … 町), and two place names closed by
a unit below the prefecture (郡・市・町), now count as one place name. Three or more place names in a row, or two
closed by 都・道・府・県, are still a list (京都奈良大阪神戸市, 北海道神奈川県), and an address followed by an ordinary
word (紀美野町役場総務課) is still reported. The prefecture units come from lang-ja's word list `prefecture-unit`,
which the rule declares; without it the rule is skipped with that reason. Official names of organisations,
programmes and exams stay reported: the analyser tags almost none of them as names, and their shape is the same as a
compound the writer can break.

### `undefined-acronym` accepts an acronym expanded with a note after it in the brackets (#170)

An acronym written as the first item in brackets, followed by a semicolon, comma or 、 and a note, now counts as
spelled out when the words right before the brackets spell it (`Tax Relief Act (TRA; P.L. 1-1)`,
`Data Retention Rule (DRR, effective 2030)`), or when the words after the separator do, up to the closing bracket
(`データ保持規則（DRR、Data Retention Rule）`). The initials are required because the same shape also opens a list
(`(MR, handbook, etc.)`, `(EPA, FDIC, GSA)`), which is still reported, and so are `(see TRA; …)`, where the acronym is
not the first item, and a Japanese name followed by only a year (`（DRR、2030年施行）`). Found on a CRS report
(American Recovery and Reinvestment Act (ARRA; P.L. 111-5)) and 総務省's white paper (オリジネータープロファイル（OP、Originator Profile）).

### `undefined-acronym`'s notation words are word lists, and the rule declares every list it reads (#170)

The words `undefined-acronym` leaves alone next to a number or on their own moved from code into word lists in each
language package: `meridiem` (AM, PM), `time-zone` (UTC, JST, ET …), `currency-code` (USD, EUR, JPY …),
`us-state-code` (the postal codes, read only in an address) and `emphasis-word` (a lone NOT or AND). Japanese
documents get the same lists, since they carry `10:00 JST` and `USD 1,000` too. The contents and the results are
unchanged: the old and new rule were run side by side over generated documents in both languages, over the examples
and over the corpus, with the same findings. The rule now declares these lists and `definition-marker` /
`definition-verb` in `extra_word_lists`. A language package that lacks one of them no longer runs the rule with that
part missing — which reported `3:30 PM`, or an acronym defined with hereinafter, as undefined — but says which list is
missing and does not run it. A language with nothing to list ships the list empty.

### `latin-spacing` reads `Phase 1 は` as a name, and skips codes and markup (#170)

A number after a Latin word and a space (`Phase 1 は`, `iOS 17以上`, `JIS X 0301 和暦`, `Node.js 22 以上`) is part of
the name, so the boundary after it is counted with the letters, as `H30 等` already was; a lone letter before a number
(`1ファイル x 1シート`) is a sign, not a name, and still counts with the numbers. An identifier outside backticks
(`confidence=0 で`) is read as one run. Three or more digit groups joined by hyphens (a phone number `073-489-5909`, a
date `2026-06-02`, a figure number `Ⅰ-4-1-3`) are not a quantity and neither side is counted; a range (`1-3ヶ月`)
still is. A space that only stands for hidden markup, such as the bracket of a link or a footnote reference
(`稼働させた[Google…](…)`, `1on1[^1on1]を`), is no longer read as a space the writer typed. Found on the Japanese
corpus (EchoNote requirements, デジタル庁's machine-readability pages, the Kubernetes overview, a city notice).

### The corpus's converters keep the words a ruby or a template carried (#170)

An HTML page's ruby is read as its base text: the reading and the brackets around it are dropped, also where the page
omits their closing tags, as HTML allows (「隆(たか)一(いち議員」 is now 「隆一議員」). A Wikivoyage page keeps the
quantities, prices, phone numbers and listings that its templates carried: `{{km}}` and `{{ha}}` as a number and unit,
`{{JPY}}` as a yen amount, `{{phone}}` as the number, and `{{vCard}}` as a listing's name and description, where
before each left a hole in the sentence (「全長の道のりです」「1日に約歩く」).

### CI fails when a committed document's result changes (#170)

`chaff ci` now runs `yarn corpus` and `yarn bench`. The corpus compares the committed documents (statutes and
`corpus/docs`) with `corpus/expected.txt`, and statutes are now compared too instead of only printed; documents kept
as URLs are compared locally after `yarn corpus:fetch`. A change that is intended is accepted with `--update` in the
same PR.

### `no-mixed-desumasu` judges only endings with a predicate, and each list on its own (#170)

A sentence whose ending has no predicate — a lead-in such as `出力するファイルは以下の通り。`, a gloss such as
`円錐形の麦わら帽子。`, a sentence cut short before `から` — is neither です・ます nor である, and no longer counts as
plain. `以下の通りである。` still does, and so does a requirement written `予約できること。`, where the verb before the
dependent noun carries the ending. A `！` or `？` followed at once by a particle (`導入しませんか？が断られた`,
`作っていた！！という人`) is inside a sentence, and the text before it is not judged. Prose is now judged against
prose, and each bulleted list (with its nested items) against itself: a です・ます article whose list is written
throughout in plain form, the usual way to write bullets, is consistent, while a list that mixes `記載します。` and
`記載する。` is still reported, and so is a plain sentence in です・ます prose. Found on ja.wikivoyage, dwango's design document and デジタル庁's guides.

## 0.12.0 — 2026-09-29

More kinds of document, checked without judgement: the corpus now has press releases, FAQs, privacy policies,
how-tos, notices, letters, agendas, job descriptions, travel guides, design and requirements documents in both
languages. A new experimental rule, `doubled-word`, catches a word written twice ("our the", をを). Word lists carry
more of the knowledge that was in code — the acronyms a reader knows, the words that qualify a superlative — and a rule
that needs a word list its language lacks says so instead of running. Fewer false positives from page furniture (in-page
navigation, date stamps, empty headings), English proper nouns and adjectival participles, and acronyms defined with
以下 / hereinafter or written beside a time or an amount.

📦 [`chaffjs@0.12.0`](https://www.npmjs.com/package/chaffjs/v/0.12.0) ·
[`@chaffjs/lang-ja@0.11.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.11.0) ·
[`@chaffjs/lang-en@0.10.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.10.0)

### `doubled-word`: a word written twice (#170)

A new experimental rule. It reports a word written twice in a row — `the the`, `is is`, 「資料をを」, 「確認確認」 —
across a line break and regardless of case, and in English two determiners where one belongs (`our the platform`,
`a the`). Same word means the same surface and the same part of speech, so `that that` (a conjunction and a
demonstrative) is left alone; the determiners are the articles and the possessives, which `@chaffjs/lang-en` now
marks with the Universal Dependencies features `PronType=Art` and `Poss=Yes` (the articles are a lexicon, `article`;
"her", an object as often as a possessive, is a lexicon `object-or-possessive` and not marked). A capitalised word
inside a sentence followed by the same word in lower case is a name and the next word ("Payment for May may be
delayed"). Interjections, adverbs, proper nouns, numbers and symbols are not counted: repeating them is emphasis or a
name (「そうそう」, "very very", "Walla Walla"). A Japanese noun of a unit or an occasion doubled to mean "each" and
followed by a particle (「会社会社で」「部署部署の」「場面場面で」) is marked `Echo=Rdp` by `@chaffjs/lang-ja` and left
alone; the nouns and the particles are lexicons (`distributive-noun`, `distributive-particle`), so 「資料資料の」 is
still reported. Other repeats a language allows are a lexicon (`doubled-word`) in each language package: "had had",
"do do", "her her", "sign in in advance", 「一つ一つ」. The position is the second word. The rule needs parts of speech
and says so when a language has none. Found on cloud.gov's API v2 notice in the corpus ("our the platform").

### A superlative that states its scope is not reported (#170)

`unqualified-superlative` no longer reports a superlative that says what it is the most of: a name and で before it
(日本で最も有名な, トヨタで最も), a noun joined to it (国内最大, 業界最速, 世界唯一の), or in / of and a noun phrase after its
noun phrase ("the best pizza in Chicago", "the most famous of the sculptures", "the best of the three"). The rule reads
the parts of speech, and the scope words come from each language package's `superlative-scope` word list, where each
word says which side of the superlative it stands on (`position: before` or `after`). A common noun before で is a means, not a scope (最少の費用で最大の効果 is still
reported), and so are 「最も効果的です」 and "the best solution" with nothing around them. Found on ja.wikivoyage and on
GitLab's and 18F's handbooks.

### The words that give a superlative its comparison are a word list (#170)

`unqualified-superlative`'s words that name a comparison (より, に比べる, のうち / among, than, compared, based on,
according) moved from a regular expression in code into each language package's `comparison-marker` word list, matched
word by word like every other list: "thanks", "accordingly", "amongst" and そのうち no longer count as a comparison, and
「に比べると」 still does. A digit in the sentence still qualifies it. A rule can now declare the lists it reads besides its
`word_list` (`extra_word_lists`); a language package without one of them does not run the rule and says why.

### `undefined-acronym` accepts an acronym defined in brackets with 以下 or hereinafter (#170)

An acronym written as a definition inside brackets now counts as spelled out: `Human Resource(以下、HR)`,
`人事部（以下「HR」という。）`, `Service Level Agreement（以下「SLA」）`, `Service Level Agreement (hereinafter "SLA")`,
`(the "SLA")`, `(aka the "GDPR")`. The words come from two new word lists in each language package,
`definition-marker` (before the acronym: 以下, the, hereinafter, aka …) and `definition-verb` (after it: という, と称する
…); a language without them keeps the older forms only. The brackets must hold nothing but those words, quotes and the
acronym, so `（以下のSRE手順）` or `(the SRE team)` still report SRE. Found on 総務省's white paper, NTT Com's onboarding
handbook and Automattic's privacy policy.

### `latin-spacing` reads a name ending in a digit as a Latin word (#170)

A run that starts with a letter and ends in a digit (`H30 等`, `EC2 で`, `IPv6アドレス`, `v1.2の`) is now counted with
the letters, not with the numbers: a writer spaces it the way they space `API を`, whatever they do after `3日`. Before,
a document that spaces Latin words and glues numbers had `H30 等` reported as a spaced number. A run that starts with a
digit (`3GBの`) still counts with the numbers. Found on デジタル庁's specification of the machine-readability checker.

### The corpus has travel guides, an onboarding handbook, a design document, a requirements document, manuals and a town's notices (#170)

`yarn corpus` now also runs on two ja.wikivoyage articles (四国八十八箇所巡礼, 下田市), NTT Com's onboarding handbook,
dwango's design of its Kubernetes manifest generator, a requirements document for a note-taking app, a 国土地理院 how-to
(URL only), two guides of デジタル庁's machine-readability checker (公共データ利用規約（第1.0版）with attribution), and a
mayor's report and a notice of 紀美野町 (committed: its site terms follow 政府標準利用規約（第2.0版）, with attribution). The
HTML converter reads the element marked `role="main"` when a page has no `<main>`, so a town CMS's menus and text-size
buttons are not read as the page's preamble.

### The list of acronyms a reader knows is a word list (#170)

`undefined-acronym`'s list of acronyms that need no spelling out (API, URL, CEO …) moved from code into each language
package's `common-acronym` word list, so it can differ by language (NG is understood in Japanese documents). The
contents are unchanged. The rule declares the list, so a language package without it does not run the rule and says why,
instead of reporting API and URL.

### A heading with no title is not a heading (#170)

A heading with no letter or digit in it — `###` alone, `## ---`, `### ** **`, `## ※`, a heading holding only an
attribute or an image — is a separator (often an empty `<h3>` left by a converter), not the start of a section a
reader can find. chaff no longer counts it as a heading: the text on both sides stays in one section for every rule
that reads sections, and `chaff tree` opens no untitled section for it. `preamble-length` therefore no longer takes an
empty `###` for the start of the body: a press release whose only deeper heading is empty has no subheading, and gets
no finding. Found on a GSA press release in the corpus.

### `undefined-acronym` leaves times, amounts, US addresses and emphasised NOT / AND alone (#170)

Capitals that belong to a fixed notation next to a number are no longer taken as acronyms: AM / PM and a time zone
after a clock time (`3:30 PM`, `2pm ET`, `16:00 UTC`), a major currency code before or after an amount
(`USD 1,000,000`, `250 EUR`), and a US state code in a postal address (`Kansas City, MO 64108`). Away from the number
they are still reported, because the same letters are also real acronyms (PM for project manager, CA for certificate
authority). A lone `NOT` or `AND` written in capitals is emphasis. TIP (a callout label, like NOTE) and USA (like US)
join the common acronyms. A capitalised ordinary word such as CASH, FAIL or a template placeholder (LINK) is still
reported: nothing in the text tells it apart from a real acronym that spells a word (CREDIT, SAFE, HUB).

### `preamble-length` does not count a page's date stamp (#170)

A paragraph that is only a date (`2025年6月20日`, `April 23, 2026`), a label and a date (`Updated 2026-03-03`,
`最終更新日：2025年6月20日`), or a label ending in a colon followed by a date-only paragraph (「最終更新日:」 then the
date) is page metadata, not preamble, and is no longer counted before the first heading. A date inside a sentence still
counts. Dates are read by the language package's date reader, and the labels are a lexicon (`date-stamp-label`) in
each language package. Found on every デジタル庁 page in the corpus.

### `agentless-passive` leaves an English participle that describes a state alone (#170)

"We are delighted to offer", "The report is based on a survey", "you are entitled to", "while you are logged in to
your account" are no longer reported: be + past participle there names a state, and there is no hidden actor to name.
The participles are a lexicon (`stative-participle`) in `@chaffjs/lang-en`, together with the adverbs of degree
(`degree-adverb`: "very surprised") that only a state takes. Real passives stay: "The decision was
made.", "No additional approvals are required.", "Errors are logged in the console." Found on offer letters, privacy
policies, contracts and handbooks in the corpus.

### `heading-echo` leaves a sentence that introduces a list alone (#170)

A first sentence that hands over to the list or table below it — one ending in a colon (`The following expenses
require receipts:`), or one with the language's hand-over phrase (「次のとおりとする。」, "as follows") — is no longer
reported, even when it repeats the heading's words: what the heading promised is in the list. One with nothing after
it in its section is still reported. The phrases are a lexicon (`lead-in`) in each language package. Found on FAQs, privacy
policies, specifications and 就業規則 in the corpus.

### The corpus has press releases, FAQs, privacy policies, how-tos, notices, letters, agendas and job descriptions (#170)

`yarn corpus` now also runs on a GSA news release, the TTS travel FAQ, a cloud.gov how-to and service notice, and
デジタル庁's announcement, privacy policy, recruitment FAQ and recruitment notice (committed: public domain, CC0, or
公共データ利用規約（第1.0版）with attribution), and on Automattic's privacy policy and offer letter, a TC39 meeting agenda,
a GitLab job description and a Japanese README (URL only).

### In-page navigation is not prose (#170)

A Markdown paragraph made only of links into the same page (`](#…)`, or a reference link whose definition points to
`#…`) and marks such as ▲ ↑ | ・ — a "back to contents" line after every section, or the entries of a table of
contents — is page navigation, not prose, and is no longer read as sentences. A list made only of such entries is not
counted as a list either (`rule-of-three`). This stopped `repeated-sentence-head` from firing on a repeated
`[▲ 目次に戻る](#目次)`, and a table of contents no longer sets the document's spacing majority for `latin-spacing` or
counts as the first use of an acronym. A paragraph where a link sits among other words, and links to other pages, are
still read.

### lang-en only counts capitalised words as proper nouns (#170)

The English tagger marks words it does not know as proper nouns, so `proper-noun-density` counted lowercase words
(linters, json, the e of e.g.) and marks (—, $). lang-en now checks the tag against the spelling: an English proper
noun is capitalised, so a tagged word with no capital is a common noun, and one with no letters is a number, a symbol
or punctuation. Names such as Chicago and acronyms such as HTTP are still proper nouns.

## 0.11.0 — 2026-09-29

Brushed up against real documents: a corpus of Japanese and English reports, minutes, specifications, contracts,
itineraries and internal notes, and a bench that plants mistakes and measures what chaff misses. Japanese checks now
rest on morphological analysis — word lists match by base form, and addresses, numbers written in kanji and place
names are recognised by part of speech rather than by pattern lists. False positives fell across `undefined-acronym`,
`ngram-repetition`, `repeated-sentence-head`, `oxford-comma-consistency` and `agentless-passive`, and `chaff --version`
prints the installed packages.

📦 [`chaffjs@0.11.0`](https://www.npmjs.com/package/chaffjs/v/0.11.0) ·
[`@chaffjs/lang-ja@0.10.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.10.0) ·
[`@chaffjs/lang-en@0.9.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.9.0)

### Word lists are matched by words and their base forms (#170)

The rules that read a word list (`sasete-itadaku`, `double-keigo`, `excessive-hedging`, `cushion-phrase-density`,
`padded-intro`, `closing-cliche`, `empty-intensifier`, `unqualified-superlative`, `ai-tell`, `hiragana-fukushi`,
`repeated-conjunction`) now split each entry with the same morphological analyser as the document and match it
word by word instead of as a substring. A verb or auxiliary written in its base form matches every conjugation
(させていただく matches させていただきました); a form written inflected matches only that form ("could" does not match
"can"). An entry no longer matches inside another word (また in またいで, 念のため in 概念のため, 最大 in 最大限,
"in addition" in "gain additional"), and a phrase broken across a line is found. The entries that were cut short to
catch every ending (させていただ, おっしゃられ, 果たし, 掘り下げ) are written in their base form. The rules declare `uses: [pos]`; without
the analyser they match the text as before, with runs of whitespace taken as one space.

### The corpus's HTML conversion drops more page chrome (#170)

Converting a fetched page now also drops navigation marked by `role="navigation"` or a breadcrumb label, a breadcrumb
trail of links joined by `>`, a block made only of links (previous/next links, a menu without a list), a line of
in-page links and marks such as `▲`, and a copyright notice closing the page. Each is recognised by structure, not by a
site's class names or wording; a block of card links that carry a title and a summary is kept.

### `oxford-comma-consistency` judges only real lists (#170)

An introductory comma (`After the review, the team fixed the bug and shipped it.`) or a comma joining two clauses is
no longer read as a list. A sentence counts only when at least two comma-separated items come before the final
and / or and share the shape of the item after it; commas inside parentheses, adjectives stacked before a noun and a
subject split from its verb do not make items.

### `agentless-passive` leaves English passives in relative clauses alone (#170)

`the report that was published last week` describes the report; it does not hide who acted in the sentence. As in
Japanese, a passive that only modifies a noun is not reported, while `The decision was made.` still is. English
past participles now also carry `VerbForm=Part`.

### `max-kanji-continuous` recognises an address by morphology (#170)

The regular-expression list that told an address (東京都港区新橋二丁目) from a long compound is replaced by morphological
analysis: lang-ja marks place names and their suffixes (IPADIC 固有名詞,地域 and 接尾,地域) with the UD feature
`NameType=Geo` (units such as 都 and 区 as `GeoUnit`, counters such as 丁目 as `NounType=Class`), and a run of kanji made only of place words, numbers and a counter after a number is an address; places listed without units (東京大阪名古屋) are not. An
organisation name that starts with a place (日本経済団体連合会) is still a long compound. The rule declares
`uses: [pos]`; without tagging it counts every run, as it did before addresses were exempt.

### `total-mismatch` adds a table column of bare numbers (#170)

A table column whose cells hold only numbers, with the unit in its header (`| Room | Hours booked |`), is now added up
against its total row. It is added only when every cell above the total is a number and the total is larger than each
item. A column headed with %, or holding only same-width numbers written without commas (years, IDs), is left alone,
as is a column mixing bare numbers and amounts with a unit; lists are read as before. A negative total is shown with its
sign.

### English sentences end after a number (#170)

"We opened in 2026. We shipped in May." is now two sentences. sentence-splitter read any number followed by a period
as a list number and never ended a sentence there, so `max-sentence-length` reported long sentences that were two, and
per-paragraph sentence counts came out low. A number that starts its line ("1. First item"), or is followed by a
lowercase word, is still not a sentence end.

### `concrete-evidence-density` counts numbers written in kanji (#170)

A section that gives `二割`, `十五分`, `一件` or `一万円` now counts as holding a concrete number, like one with digits.
lang-ja marks a word its morphological analysis reads as a number (IPADIC 名詞,数, written in number characters) with the
UD feature `NumType=Card`, and the rule looks for that feature in any language. Set phrases the dictionary holds as one
word (一人ひとり, 二人三脚, 三日坊主, 十分) are not numbers, and neither are 数年 or 何人.

A rule can now declare `uses: [pos]`: part-of-speech tagging is prepared when such a rule runs, but unlike
`requires`, the rule still runs without it. `concrete-evidence-density` and `ngram-repetition` use it, so their
morphology-based judgement no longer depends on some other tagging rule happening to be on.

### `yarn bench` plants mistakes for more rules, in more kinds of document (#170)

The seeded-mistake benchmark now also plants a joined paragraph, a heading echoed by its first sentence, heavy bold,
emoji and dashes, team jargon, a dropped required section, glued kanji, a middle-dot list, doubled honorifics,
overused 「させていただく」, kanji adverbs, agentless passives, expletive openings, a flipped Oxford comma and a recased
heading. New self-written samples in both languages cover a press release, an email, a proposal, a report with a
table of figures, a README and a blog post. A mistake is planted only where its rule runs (its languages and genres),
and the bench passes the team's jargon and required sections as `chaff.yaml` would.

### Japanese government reports, minutes, plans and specifications in the corpus (#170)

The corpus now holds pages from 総務省's 情報通信白書 (URL only) and デジタル庁's annual report, council minutes, policy
plans and data specifications (committed under 公共データ利用規約（第1.0版）with attribution). `yarn corpus:fetch` reads a
page in the encoding it declares (Shift_JIS as well as UTF-8), and the HTML conversion reads only `<main>` when there is
one and drops asides, footers, forms, XML declarations and lists made only of links.

### `repeated-sentence-head` leaves list items alone (#170)

Items of a list are written in parallel on purpose (`1. SRE に関するカンファレンス…`, `2. SRE に関する…`, "Take a look
at …"), so a run of sentences opening the same way no longer continues from one item to the next. Prose before and
after a list does not join into one run either. Inside one item's paragraph, or in running prose, runs are reported as
before.

### `ngram-repetition` counts phrasing, not the name of the subject (#170)

A long report naturally repeats its subject (`state and local tax`, `the HTTP status code`, `the Disclosing Party`), and
that was reported as repeated phrasing. With part-of-speech tagging, a repeated phrase now counts only if the part of
the sentence it covers holds a verb or an auxiliary (`ることができます`, `it is important to`). In English a verb right
before a noun or adjective is a modifier (`the upcoming fiscal year`), not a predicate. Without tagging, the rule
behaves as before. Found across the corpus's reports, RFCs and contracts.

### The corpus's wikitext conversion closes the gaps left by dropped templates (#170)

A Wikivoyage template the converter drops no longer leaves a space before punctuation (`Airport , but`) or a double
space in the text chaff reads.

### Japanese 「3.2節」「第3章」「3.2.1項」 are references (#170)

`dangling-reference` now reads a section, chapter or clause written in Arabic numerals in Japanese prose (「3.2節」,
「3.2 節」, 「３．２節」, 「第3章」, 「3章」, 「3.2.1項」) and reports it when the document has no such heading. A chapter
matches `## 第3章` (also under a `#` title) or `## 3. …`. Counts (「全3章」, 「3章構成」), other words (「3.2節約」,
「3項目」), versions, dates and a heading's own number are not read. Statute addresses in kanji (第三章, 第二節) keep
their own path.

### `undefined-acronym` no longer counts shouting, requirement words, identifiers or licence names (#170)

A run of capitalised words (a disclaimer, “AS IS”), the RFC 2119 words (MUST, SHOULD, MAY …), identifiers joined to
digits (`AC-2`, `MS.TEAMS.1.1v1`) and `CC BY` are not acronyms. `ATT&CK` and `M&IE` are one word. An expansion may
also be `Tax Cuts and Jobs Act [TCJA]`, carry quotes (`(“MNDA”)`), or sit next to any use, not only the first.
`concrete-evidence-density` names a section without a heading by its opening words, not by a fixed Japanese word.

### Page headers and footers of a paged text are not prose (#170)

A plain-text document copied from paper, such as an RFC, repeats a footer and a header around every page break
(`\f`). They are no longer read as sentences, so they stop counting as a repeated phrase or a long sentence. Markdown
documents are unchanged. Found on RFC 3693 in the corpus.

### `--compact` ends with a tally in the document's language (#173)

On a Japanese document, the last line of `--compact` now reads `指摘 6 件、動いていない rule 33 件` instead of
`6 findings, 33 rules not run`, like the rest of the screen. The severity word on each line (`warning`, `error`) stays in
English, because tools read it. English documents are unchanged.

### The corpus has English reports, requirements, contracts, itineraries and internal docs (#170)

`yarn corpus` now also runs on CRS reports, requirement and design documents (a CISA baseline, an F Prime SDD, a
requirements RFC), standard contracts (Common Paper, Bonterms), Wikivoyage itineraries, and 18F handbook and guide
pages. Public-domain ones are committed; the others keep only a pinned URL. A manifest entry can name its source
`"format"` (`wikitext` or `html`); `yarn corpus:fetch` stores such a source converted to Markdown.

### `yarn bench` measures what chaff misses (#170)

Self-written samples in Japanese and English (itinerary, quote, minutes, design doc, requirements, policy, note) get one
planted mistake at a time: a wrong weekday, swapped rows, a dropped item, a broken reference, a skipped number, a second
definition, joined sentences, a mixed register, nested 「の」, a dropped acronym expansion. Per rule, it counts which ones
chaff finds near their line and what it reports on the clean samples, against `test/fixtures/bench/expected.txt`
(`yarn bench --update` accepts a change).

### `chaff --version` (#174)

`chaff --version` (or `-v`) prints the version of chaffjs and of the language packages it bundles, one per line, and
exits 0. Before, `--version` was taken for a file to check.

### A plain-text specification's top-level sections are read (#170)

In a `.txt` document written like an RFC, a top-level heading such as `5.  Security Considerations` (a number, a dot,
two spaces and a short title that is not a sentence) is now a section, so `See Section 5` finds it. Markdown documents
are unchanged: a one-level number there is still a section only in a heading. Found on RFC 9457 in the corpus.

### lang-ja reads 「1.2 万円」 as 12000 yen (#170)

A number written with a space before 万, 億 or 兆 (`1.2 万円`, `26.7 万行`, `3 億円`) was read as two numbers, so the
amount became 10000. It is now one number. Without part-of-speech tagging, `1.2万円` was also read twice (1.2 万円 and 10000
yen); it is now one amount. This matters to `total-mismatch`, which adds such amounts.

### `undefined-acronym` knows more common acronyms (#170)

Acronyms most readers know without an expansion — DNS, IP, TCP, SSH, TLS, UTF, PC, IT, SDK, PNG, GB, CEO, US, EU and
similar — are no longer reported. Field and in-house acronyms (KEP, SIG, EMEA, APAC) still are. Found on the Kubernetes
docs and the GitLab Handbook in the corpus.

### `max-kanji-continuous` does not count a postal address (#170)

An address such as 東京都港区新橋二丁目 is written the only way it can be, so it is no longer reported as a long run of
kanji. lang-ja names what cannot be split in a new word list, `unsplittable`; a run of kanji is exempt only when the whole run matches, starting with a prefecture, or a
city, ward, town or village ending in 丁目. Other long compounds (東京都知事選挙管理委員会事務局) are still reported.

### `no-mixed-desumasu` counts 「〜ください」 as polite (#170)

「〜ください」 was read by its dictionary form 「くださる」, which is not in the polite word list, so a polite document
ending with 「詳しくは〜をご覧ください。」 had those sentences reported as the odd ones out, and a plain document hid a
polite 「〜してください。」. A sentence ending is now matched by how it is written as well as by its dictionary form, and
only the ending is read: a polite phrase quoted mid-sentence (「ご覧ください」という表現を使う。) no longer makes a plain
sentence polite. Found on the Kubernetes Japanese docs in the corpus.

### lang-ja places words where they are written (#170)

kuromoji's word positions drift after a cluster of symbols (`)、`, `**、`) or an emoji, so from there on every word in
the paragraph carried a position one or more characters too early. A word from the next sentence could land in the
previous one, and numbers and dates were read from the wrong characters (`2026年8月1日` came out as `06-08`). lang-ja now
places each word by matching its text against the paragraph. Found on the Kubernetes Japanese docs in the corpus.

### English reads bracketed citation tags as another document (#170)

A reference written with a citation tag in capitals, as RFCs cite, is no longer looked up in this document:
`Section 15 of [HTTP]`, `[HTTP], Section 12.1`, `[URI], Section 5`. Found by running chaff on RFC 9457 in the corpus.

## 0.10.0 — 2026-09-28

Consistency and arithmetic: three experimental rules check what a schedule or a quote says against itself — a weekday
beside the wrong date, a date out of order, a total that is not the sum of its items. Sentence splitting stays fast on
one long paragraph, English screens read naturally, and more statute knowledge moved out of code into the `statute`
profile and lang-ja's word lists.

📦 [`chaffjs@0.10.0`](https://www.npmjs.com/package/chaffjs/v/0.10.0) ·
[`@chaffjs/lang-ja@0.9.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.9.0) ·
[`@chaffjs/lang-en@0.8.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.8.0)

### lang-ja reads other documents' names from word lists (#151)

The words that make another document's name (`民法第709条`, `契約書第6条`) — the kinds of document, the law titles that
contain kana, the promulgation note after a title, and 本/当 for this document — moved from lang-ja's code into its word
lists (`document-kind`, `kana-title-kind`, `name-note`, `self-prefix`). They stay in the language package, not the
`statute` profile, because contracts and other documents cite laws too. Output is unchanged.

### Old-style paragraphs come from the statute profile (#151)

Old statutes number no paragraph after the first; an indented line inside an article whose line carries body text is
the next paragraph. lang-ja used to decide that on its own; the `statute` profile now states it
(`unnumbered: { indent, inside, depth }`), and core applies it. The tree is unchanged for documents read as statutes.
A document without the `statute` profile (fewer than three article lines and no `profile:` setting) now reads such a
line as body text of the article. Set `profile: statute` for a short excerpt.

### The 読み替え rule comes from the statute profile (#151)

A reference inside a 読み替え quote (「第九十九条」とあるのは「第百条」) belongs to the text being read in, not to
this document. lang-ja used to decide that on its own; the `statute` profile now states it once
(`relative.substitution`, with a new `document` field naming what such references point to), and core applies it.
Two visible differences: a quote after 「とあるのは、」 (with the comma) is now read as a 読み替え too, as it already was
for 前条 and 同項; and a document without the `statute` profile (fewer than three article lines and no `profile:`
setting) no longer treats these quotes specially. Set `profile: statute` for a short excerpt.

### `total-mismatch`: a total that is not the sum of its items (#142)

A new experimental rule. In a list or a table, a line starting with a total word (`合計`, `小計`, `Total`, `Subtotal`)
is compared with the amounts above it in the same unit and column, and a total that matches no way of adding them up
is an `error` (`The total $1,600.50 is not the sum of the amounts above it ($1,500.50)`). A subtotal followed by tax
and a total, and a grand total of subtotals, are accepted. Discounts written `-$50` or `▲50,000円` are taken away.
Amounts in parentheses, a column with another unit, and a line with two amounts in one column leave the total
unjudged. The total words are a `total-label` word list in each language package.

### Sentence splitting stays fast on one long paragraph (#141)

A long paragraph with no blank lines (a `.txt` file, a long list) no longer makes sentence splitting slow down with
the square of its length. Both language packages now cut the paragraph where sentence-splitter has closed a sentence
and holds no open bracket, and split each piece on its own. The sentences and their offsets are the same as before;
this is checked against the splitter itself over generated text in `test/test_sentence_split_chunks.ts`.

### `date-order`: a date out of order in a schedule (#142)

A new experimental rule. In consecutive list items or table rows that each hold one date, a date that goes against
the direction of the rest is a `warning` (`2026-04-15 breaks the order of the dates around it (after 2026-05-01)`). The direction is taken
from most of the steps, so a newest-first history is a right order; a sequence with as many steps each way, a line
with two dates, dates of different precision, and dates in running text are not judged. It reads the dates the language
packages already normalise, so it works the same in any language.

### `date-weekday-mismatch`: a date and its weekday disagree (#142)

A new experimental rule. A date written with its year and its weekday (`2026年10月1日（金）`, `Friday, 1 October 2026`)
is checked against the calendar, and a wrong weekday is an `error` that says which day it really is. A date without a
year, and a weekday that is not right beside a date, are not checked. The language packages read the weekday
(`（木）`, `木曜日`, `Thursday`, `Thu`, `(Thursday)`), and name the days in a `weekday` word list; core compares.

For adapter authors: a date mention may carry `weekday` (0 = Sunday), and a `weekday` lexicon names the days.

### English screens read naturally (#158)

On an English document, words chaff lists are joined with `, ` instead of `、` (`No heading for "Risks, Costs"`);
`internal-jargon` says a phrase "may only be understood inside your team"; jargon is matched regardless of case, so a
phrase at the start of a sentence is found; and the compact tally says `1 finding` and `1 rule not run`.

## 0.9.0 — 2026-09-28

What statutes and contracts showed once chaff read them whole: knowledge of a kind of document now lives in YAML
(a bundled `statute` profile), relative references like `前条` and `同項` are read and checked, English reference
lists and Part-level definitions are read as written, and a document chaff could not read says so instead of passing.

📦 [`chaffjs@0.9.0`](https://www.npmjs.com/package/chaffjs/v/0.9.0) ·
[`@chaffjs/lang-ja@0.8.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.8.0) ·
[`@chaffjs/lang-en@0.7.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.7.0)

### A document whose numbered clauses could not be read says so (#140)

Contracts taken out of PDFs often have their clauses indented deeper than a numbered line, or run into the text,
so the tree held almost none of them and the structure rules reported nothing — which read as "checked and fine".
When the text has at least five clause numbers (`11.3. Liability Cap`, or `1.   TERM` at the start of a line) and the
tree read fewer than a quarter of them, `dangling-reference`, `numbering-gap` and `duplicate-definition` are listed as
not run, with both counts. A clause number in running text counts only after a sentence break, so `Version 1.2
Released` and `Figure 2.1 Revenue` do not. Many of CUAD's SEC-filed contracts (not committed) are now reported this
way; none of the committed documents is.

### English: a definition "In this Part" is compared within the Part (#140)

Definitions after `In this Part—` were held to their own section, so a word defined twice inside one Part, in two
sections, went unreported. They are now compared within the Part (`In this Chapter` within the Chapter); two Parts
may still define the same word. Definitions in sections that declare no scope are compared across the document, as
before. A document with no Part heading keeps the section as the scope.

For adapter authors: `StructurePatterns.definitionScopeDepth` is new and optional (the depth of the unit a scope
line covers).

### English: every member of a reference list is checked (#140)

In `Sections 1, 2 and 9`, only `Sections 1` was a reference, so a missing Section 9 went unnoticed. Each member is now
a reference with the list's numbering and document (`sections 5(7), 29(2) and 9 of the X Act` all point into that
Act). A member that is only parentheses stands beside the part written the same way: `45(3)(b) and (5)` is 45.5,
`58(2)(c) to (g)` is 58.2.g. After a singular word, a number is a member only where the list goes on or ends, so
`Section 3 and 4 days` does not name Section 4. A member with a letter (`45A`) is not read, as the reference itself
would not be.

### English: inserted subsections `(A1)` and `(2A)` are read (#140)

An amendment inserts a subsection between two others and numbers it `(A1)` or `(2A)`. lang-en did not read these,
so the lettered items under `(A1)` became the section's own and `(1)` nested under `(b)`. They are now subsections
outside the sequence (no ordinal, so `(1)` after `(A1)` is still the first, and no numbering gap is reported). The
three UK Acts in the corpus get their subsections right; lint output is unchanged.

### Relative references are read and checked, in a statute (#138)

With the `statute` profile, `前条` `次項` `同号` `本条` `前各項` `前二項` `前条第二項` and an address written without
its article (`第一項`, `第二号`) get an address from where they are written, so `dangling-reference` checks them like
`第二十条第一項`. `前・次` count within the same article or paragraph (articles across the whole document); `同` is the
last address named at that depth, so `前項` does not change what `同条` means. A bare address continues a list
(`第三十三条第七項若しくは第九項`, `第二十七条（第四項を除き、第五項…）`). Inside a 読み替え quote they are not read,
and one that cannot be placed (the `前条` of the first article, one after `別表第一第一号`) is left out rather than
guessed. The words, units and list joiners are all in the profile's `relative` section. A reference into another law
written with an abbreviation in its law-number note (`…（平成十三年法律第百四十号。以下「X」という。）第二条`) is now read
as that law's.

### A caption line before an article is its heading, in a statute (#138)

A statute puts an article's caption on the line above it (`（解雇の予告）` then `第二十条　…`). With the `statute`
profile, that line becomes the article's `:heading` in `chaff tree`, when the article has none of its own. The shape
of a caption is the profile's `caption` pattern, so the code knows nothing about brackets. An article written
`第1条（目的）` keeps its own heading, and old-style paragraphs under a captioned article are still read.

### Document profiles: knowledge of a document type lives in YAML (#146)

What is true only of one kind of document now lives in `packages/chaff/profiles/*.yaml`, not in code. The first
profile is `statute` (Japanese). It holds the address grammar that `max-kanji-continuous` skips (#139): the pattern
of `第二十二条第二項` and the words that join addresses. A profile is chosen by `by_path` → `profile`, then
`profile:` in `chaff.yaml`, then the profile's own `detect` pattern (for `statute`, three or more lines shaped like
`第一条　`). `profile: none` turns it off, and `chaff tree` shows the choice as `:profile`. A Japanese document that is
not a statute no longer has its addresses skipped; name the profile to get that.

### `前二項` and `前三条` are not quantities (#138)

A statute's `前二項` means "the two preceding paragraphs": an address, not the quantity 2 項. The `statute` profile
lists `前` + kanji numeral + a statute unit (`条 項 号 章 節 款 目 編`) as an address, and a number inside any profile
address is not a quantity. `前二年` (the previous two years) still is. Without a profile, `前二項` is read as 2 項.

### `max-kanji-continuous` does not count legal addresses (#139)

`第二十二条第二項` and `第五十二条の二第一項` are how a statute writes an address, in kanji numerals, and cannot be
broken up; `第` and `条` / `項` / `号` already show where the words break. An address made of `第`, a kanji numeral and
a unit (`条 項 号 章 節 款 目 編`, with an optional `の` branch number) is no longer counted, and splits the run it sits
in — when what follows is not kanji, another address, or a word statutes attach to one (`各号`, `及`, `本文`, `後段`, …).
`第一条件` and `第十項目` are words, not addresses, and are still counted. A long compound beside an address
(`独立行政法人等情報公開法第五条`) is still flagged.

### Report a wrong or missed finding from your own document (#133)

`npx chaffjs feedback <file> --rule <rule-id> [--line N]` (a wrong finding) or `--missed --line N` (something
chaff should have said) writes an issue draft to `.chaff-feedback.md`: chaff's version, Node and OS, the file
name, language and genre, one finding and its message, only the two lines on each side of it — never the whole
document — and the reported rule's own setting in `chaff.yaml` (all of it only with `--with-config`). When a rule
has several findings in the file, `--line` picks one. It prints a shell-safe `gh issue create …` and a link that
carries the title only, and sends nothing itself. The Claude Code skill points an agent to it when the person disagrees with a finding.

### The structure rules read English statutes

Three UK Acts from legislation.gov.uk — the Data Protection Act 2018, the Consumer Rights Act 2015 and the
Arbitration Act 1996 — join the corpus (Open Government Licence v3.0), and the corpus test now covers each
document in its own language. The English adapter reads them without false positives:

- lowercase references (`section 86(7)`) are read, as statutes write them;
- a list of references ending in another law's name (`Article 58(2)(c) to (g) and (j) of the UK GDPR`,
  `sections 5(7), 29(2) and 9 of …`), a gloss before the name (`section 4(2)(a) (exception …) of the … Act`),
  and `of that Act` all point into the other law, as do references inside a gloss after such a reference;
- a document numbered by Sections is not searched for an `Article` it cites (a reference whose numbering word never
  heads a line is into another document). References carry the word as `:numbering` in `chaff tree`;
- definitions after `In this section—`, `In this Part, …` or `This section applies where …` hold only in that
  section, and `"X" has the meaning given in …` points at a definition instead of making one.

For adapter authors: `StructurePatterns.opensDefinitionScope` and `NumberedLine.numbering` are new and optional.

### `latin-spacing` no longer counts article numbers

`第3条` and `第4条第2項` are how an address is written, not a spacing choice. They were counted, so a page citing many
articles made its ordinary spaced `2 か所` look like the odd one out. A number right after `第` is now not counted.

## 0.8.0 — 2026-09-28

What an English user's first run and four real statutes showed: chaff now speaks English to an English
document, reads the way statutes are actually written without false positives, and ships a Claude Code skill.

📦 [`chaffjs@0.8.0`](https://www.npmjs.com/package/chaffjs/v/0.8.0) ·
[`@chaffjs/lang-ja@0.7.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.7.0)

`@chaffjs/lang-ja` is 0.7.0 (the statute patterns live in it) and `chaffjs` depends on exactly that version.
`@chaffjs/lang-en` stays at 0.6.0; only its README changed.

### The structure rules read real statutes (#130)

Four statutes from the e-Gov law API — 労働基準法, 個人情報の保護に関する法律, 民法, 会社法 — are now in the repository
(`corpus/laws/`, public domain under Article 13 of the Copyright Act), and a test requires the structure rules to
find nothing in them, since a statute in force is consistent. On the first run they reported hundreds of false
positives; each pattern is now read the way a statute writes it:

- items (一, 二) of an unnumbered first paragraph are addressed `article.1.item`, so they no longer collide with
  paragraph 2, and paragraphs and items are separate numbering sequences;
- an old statute's unnumbered later paragraphs (a line indented with a full-width space) are paragraphs;
- deleted articles written as a range (「第四十三条から第五十五条まで　削除」, 「第五百十六条及び第五百十七条　削除」);
- references into another statute written with its number (「…法（昭和二十三年法律第百二十号）第三条」), and the
  references that continue such a list (「…第百条第一項、第百一条、第百二条の二」), even past a parenthetical;
- references inside 「」, which in a statute quote the text of another (読み替え);
- definitions scoped to their article (「前項に規定する『反対株主』とは」).

`yarn corpus:fetch` refreshes the statutes from e-Gov; `yarn corpus` prints what the structure rules find in them.
In `chaff tree`, an item directly under an article is now `3.1.1` rather than `3.1`.

### A Claude Code skill ships with chaff

`npx chaffjs skill` writes `.claude/skills/chaff/SKILL.md` in the current folder (`--global` writes it under
`~/.claude/skills/`), so Claude Code knows how to run chaff, read a finding, choose between fixing the text,
`stet` and changing the rule, and tune `chaff.yaml` through `rules --json` and `relax --why`. Running it again
updates the skill; a copy that differs — perhaps edited by hand — is kept unless `--force` is given. The skill is
in the npm package under `skills/`.

### chaff speaks English to an English document (#123)

The screen around the findings was Japanese whatever the document: the divider, "relax this rule", the
summary, the list of rules that did not run, the header. It now follows the document's language — Japanese for
a Japanese document, English for any other — and a run over several files ends with one summary in their
language, or in the terminal's when they differ.

Output that is not about one document — `--help`, `genres`, `init` (and the `chaff.yaml` it writes), `explain`,
`relax` / `strict` / `off`, `rules --json`, `baseline`, `suppressions`, `tree`, `cite` and the warnings about
settings — follows `language` in `chaff.yaml`, then the terminal's locale (`LC_ALL`, `LC_MESSAGES`, `LANG`),
then English. `explain`, `rules --json` and `relax` used to assume Japanese when `chaff.yaml` named no
language; they now use the same choice, so an English user sees limits counted in words.

Not yet in English: `chaff test` (the checks that read meaning) and `chaff eval`.

### The reason a rule did not run, and `--genre` for a check (#123)

An experimental rule that needs parts of speech (`adverb-overuse`, `expletive-construction`) was listed as
not run because "the adapter returned no parts of speech". The real reason was that it is experimental and
off: the tagger is only prepared for rules that run. The missing-tags reason is now given only after the
rule's level has been checked, so it says "still experimental" (or "turned off in the settings").

`--genre <genre>` now sets the genre for a check, as `chaff genres` has always said; before, only `init`
read it. It wins over `chaff.yaml` for that run, the header says the genre came from `--genre`, and an
unknown genre stops with the way to list them. It reaches `test` and `eval` too, and an unknown genre is refused before any command runs. The value after
`--genre`, `--sarif` or `--rule` is no longer taken for a file to check.

### Third-party language packages are loaded (#122)

The READMEs have always said an official adapter is `@chaffjs/lang-<lang>` and a third-party one is
`chaff-lang-<lang>`, but chaff only ever tried the first, so a third-party package was never loaded. chaff
now tries `@chaffjs/lang-<lang>` and then `chaff-lang-<lang>`. An installed package that fails to load is
reported as it is, without falling through to the next; when neither is installed, the message names both.

## 0.7.0 — 2026-09-27

What building a house style from real model texts showed chaff was missing: a way to keep a rule when the
models run past its loosest level, notice of settings that do nothing, headings read without their
attributes, and two orthography rules a style needs.

📦 [`chaffjs@0.7.0`](https://www.npmjs.com/package/chaffjs/v/0.7.0)

`@chaffjs/lang-ja` and `@chaffjs/lang-en` stay at 0.6.0. Nothing in them changed.

### A rule's limit can be a number, and a setting that does nothing is reported (#115)

When the four levels are not enough — a style whose model sentences run past the loosest level —
`chaff.yaml` can give a rule its limit as a positive number (`max-sentence-length: 260`); the level
counts as `normal` and `chaff rules --json` shows the number in effect. A rule name chaff does not know
(usually a typo) and a value it cannot read are now reported on standard error by `lint` and
`rules --json`, instead of being dropped while the writer believes the setting applies.

### Heading attributes are not part of the heading (#116)

A heading that carries a kramdown or pandoc attribute list (`## Install {#install}`, `## Notes {: .note}`)
is now read without it. `heading-echo` missed a sentence that merely repeats such a heading, and the tree
put `{#a3}` into an article's heading. Braces that are words (`## {name} の設定`) are kept.

### Two orthography rules (#117)

- `preferred-term` — the team lists spellings under `prefer` in chaff.yaml (`サーバー: サーバ`), and each
  avoided spelling is reported with the one to use. An avoided spelling that is part of the preferred one
  (`ユーザ` inside `ユーザー`) is not. With nothing listed it says nothing.
- `latin-spacing` (Japanese) — whether Japanese and Latin letters or digits are separated by a space is a
  choice either way; mixing both in one document is what this reports, pointing at whichever the document
  uses less. Letters, the space before a digit and the space after one are counted separately, since
  `を 3回` (space before the number, none before its counter) is ordinary. A unit written after a number
  (`3GBの`, `10ms 待つ`) counts with the number, not as a Latin word.

Both are experimental, so a style turns them on in chaff.yaml.

## 0.6.0 — 2026-09-27

Documents with structure — contracts, statutes, specifications, manuals — become a tree with addresses,
and three things that tree makes checkable now run: references to provisions that are not there,
numbering that skips or repeats, and answers whose citations are not in the source. chaff still only
reports; nothing is rewritten.

📦 [`chaffjs@0.6.0`](https://www.npmjs.com/package/chaffjs/v/0.6.0) ·
[`@chaffjs/lang-ja@0.6.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.6.0) ·
[`@chaffjs/lang-en@0.6.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.6.0)

All three packages ship at 0.6.0 and `chaffjs` depends on exactly that version of both adapters: the
adapters gained `structure`, and an older adapter would leave `chaff tree` refusing Japanese and English.

### `chaff tree`: a document as a tree with addresses (#110)

Contracts, specifications and manuals have structure that a reader navigates by: Article 3,
paragraph 2, item (a). `chaff tree <file>` prints that structure as an S-expression, or as JSON with
`--format json`. It shows sections, numbered articles and items, and the definitions,
cross-references, obligations and quantities inside them. Addresses are normalised: 第3条第2項 is `3.2`,
and Section 4.2(a) is `4.2.a`. A reference carries the same address form as the tree, so its target can be looked up.

It reads `.txt` as well as Markdown, because contracts rarely come with headings. Code blocks and inline
code are never read as numbers or references.

How a language numbers its articles lives in the adapter (`structure`, an optional field; the API stays
at version 1). Japanese and English ship with it. A language without one is refused with a reason
rather than answered with an empty tree. An adapter that chaff does not bundle is looked up as
`@chaffjs/lang-<language>`, so a language can be added by installing its package.

### Japanese by morphology, chapters and dates (#111)

Parts, chapters and sections (第1編・第2章・第3節, PART I, CHAPTER 2) nest above articles, and dates are
read as leaves (`2024年4月1日` and `April 1, 2024` are both `2024-04-01`). Japanese quantities are read by
morphological analysis: a number followed by a counter is a quantity, so 8割 and 5件 are read without a
unit table. A dotted number followed by a unit (`1.5 倍`, `2.5 days`) is an amount, not section 1.5.
Mid-sentence "May" is the month, not the permission. Fifteen sample documents in Japanese and English
(contracts, terms, work rules, statutes, specifications, manuals, papers, and prose that must not be
misread) are compared whole against trees that were read and checked by hand.

### Structure rules (#112)

Three experimental lint rules read the tree:

- `dangling-reference` — a reference to an article or section that is not in the document. A reference
  naming another document (民法第709条, Section 9 of the Master Agreement) is not looked up, and
  第4条第1項 resolves to article 4 when its first paragraph carries no number, as Japanese statutes write it.
- `numbering-gap` — Article 5 right after Article 3, two paragraphs numbered 2. Only siblings are
  compared, so Section 101 / 201 across chapters is fine; a list restarting at 1 begins a new sequence.
- `duplicate-definition` — the same term defined twice. Whether the two definitions conflict is not
  decided; the second place and the first line are shown.

They work on `.txt` contracts as well as Markdown, a language whose adapter cannot read structure skips
them with a reason, the tree is built only when one of them runs, and `chaff eval` does not calibrate
them for a language that cannot run them.

### Long documents (#113)

Finding a finding's line no longer scans every line for every finding. A long contract with many
findings was paying lines × findings.

### `chaff cite`: check an answer's citations (#114)

`chaff cite <source> <claims.json>` checks citations `[{ "address", "quote" }]` against the source: the
address must be in the tree and the quote written within it. A quote from the wrong place reports where
it actually is; a changed number or a paraphrase is not found. Whitespace and line breaks are ignored
and characters compared under NFKC per grapheme (３０ = 30, ｶﾞ = ガ). Code in a section can be quoted.
Any failed citation exits 1, so an answer can be checked like a unit test.

### Guide (#107, #108)

A guide in English and Japanese, including what chaff reads and what to do when it will not run.

## 0.5.1 — 2026-09-13

A patch. Nothing new runs; three things stop being reported. All three were found by pointing chaff
at its own documents through the SARIF output that 0.5.0 added.

📦 [`chaffjs@0.5.1`](https://www.npmjs.com/package/chaffjs/v/0.5.1)

`@chaffjs/lang-ja` and `@chaffjs/lang-en` stay at 0.5.0. Nothing in them changed.

### The output found its own mistakes (#101, #104)

In a terminal the 45 findings on chaff's own repository were lines nobody scrolled to. On the Security
tab the breakdown was readable, and the largest entry turned out to be the tool's own error rather
than the documents'.

### `concrete-evidence-density` asked specifications for numbers (#101)

A section headed `error`, saying what `error` means, needs no number, no code and no link. The rule's
reasoning — nothing to take away — does not describe a definition.

The spec had scoped this rule to `blog`. The implementation widened it to `business` and `technical`,
and only the `business` half was ever justified in writing. `technical` is out again. `business`
stays, where a section of principles with nothing concrete in it really is a problem.

Seventeen findings on chaff's own specifications, gone.

### A trailing cross-reference is not the end of the sentence (#104)

```
これを設計の最優先制約とする（§17）。
```

The predicate is とする, not 17. Specifications hang cross-references off the end of sentences.
Counting them put the end of every sentence inside a bracket, and `taigen-dome-in-prose` read the lot
as noun-ending prose. 87 sentences became 60.

A sentence with nothing left once the bracket is removed keeps it, because there the bracket is the
content.

### A term with one particle is not a phrase (#104)

```
7  "etectorは"     ← detectorは
5  "はadapter"
4  "adapterを"
```

`ngram-repetition` accepted any eight-character window containing one hiragana as phrasing. A
technical term with a particle attached clears that bar, and a specification repeats its terms on
purpose.

Measured on real documents, genuine phrasing carries around seven hiragana; a term plus a particle
carries one or two. The bar is three. The true positive that motivated the rule (`ではありません。`,
eight times) still reports.

### Also

chaff's own documents now pass chaff. Sixty noun-ending sentences were given predicates, one long
sentence was split, and the rule count in the README was wrong (42 where there are 45).

`examples/` was left alone. Those are published articles, and rewriting them would destroy the one
thing they are there for.

## 0.5.0 — 2026-09-13

Findings reach the pull request. 17 of 42 rules now run by default, against a written bar that
requires evidence from real documents. A wider corpus and an external review found eleven defects,
one of them in a rule that had shipped since 0.0.1.

📦 [`chaffjs@0.5.0`](https://www.npmjs.com/package/chaffjs/v/0.5.0) ·
[`@chaffjs/lang-ja@0.5.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.5.0) ·
[`@chaffjs/lang-en@0.5.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.5.0)

### SARIF (#86)

```bash
npx chaffjs . --sarif report/chaff.sarif
```

Uploaded to GitHub code scanning, a finding lands on the changed line of the pull request, where the
person who wrote it is already looking. A finding in a log has to be gone and fetched.

Each rule ships its rationale and its fix with the message, so opening a finding tells you what to do
about it. Pointing at a problem without that leaves the writer nowhere to go.

Two things were fixed while building it.

The message was rendered in the config's language, not the file's, so English documents carried
Japanese text. `by_path` puts two languages in one repository, so the language has to come from
the file.

The version was also nearly written as a constant. scoria did exactly that in its 0.1.1 and shipped
findings attributed to a release that never produced them.

### The bar for running by default (#92)

The default surface was 10 rules of 42. Moving a rule there now requires:

1. it fired on the 20 published articles in `examples/`
2. the findings were read one by one and judged correct
3. `chaff eval` puts it under the 5% false-positive target

**A rule that has never fired does not qualify.** Working on a synthetic fixture proves it is not
broken. It does not prove it should speak by default, and zero findings does not tell a good rule
from a broken one.

Seven rules passed. Three were held back by it.

`agentless-passive` is right four times in five, which is not enough for a default.
`title-case-consistency` and `contraction-consistency` miss the eval target at every threshold, and
ignoring your own instrument is not an option.

`eval` itself was measuring rules that could never run — it checked `use_for` but not `languages`,
`requires` or `from`. Sweeping a rule that cannot fire makes "zero at every threshold" look like
careful writing.

### What eleven articles showed that two did not (#91)

The English corpus went from 281 lines to 3328. `heading-echo`, `stable` since 0.0.1, was firing on
**72.7%** of it.

```
"ToolsAgent"           → "GraphAI provides ToolsAgent components that use LLMs to dynamically invoke…"
"Cinematic Animations" → "In addition to slide-based presentations, you can create cinematic effects…"
```

The heading's words are present and the sentence adds a great deal. The rule's own reasoning — the
reader gains nothing by reading on — does not hold here. It now measures what is left once the
heading is removed: six words in English, twenty characters in Japanese.

It was also comparing case-sensitively, so `Generating` and `generated` were different words and real
echoes went unreported.

Bare `https://…` URLs were never masked either. Without the GFM autolink extension mdast leaves them
as plain text, so a heading matched identifiers inside a link.

At two articles all of this looked fine.

### Rules the team writes (#77 shipped in 0.4.0, extended here)

```yaml
jargon:            [横展開, 握る, 巻き取]
required_sections: [リスク, 費用]
```

chaff holds no list of its own. Which words are internal, and which sections a proposal must have,
differ by organisation. **A tool that decides that for you gets switched off by everyone it decided
wrong for.** With nothing listed these rules say nothing, and they never ask to be filled in.

### Composite signals and `no-em-dash` (#88)

`ai-generated-composite` fires only when three or more weak signals coincide, and still does not say
the text was generated — it marks a place to reread. It **adds** a finding rather than replacing the
contributing ones, because two of the seven inputs are stable warnings that stand on their own.

It reads other rules' results, so it runs as a second pass rather than as a detector.

`no-em-dash` carries a different severity per language. `warning` in Japanese, where the typography
is awkward. `info` in English, where the dash is a legitimate tool. It is also one of the
better-known marks of generated text.

Severity can now be written per language anywhere, reusing the fold that `levels` already had.

### `contraction-consistency` (#89)

The last entry in the spec's rule catalog. It needed `Lexicon` to express a pair.

```yaml
- pattern: "don't"
  instead_of: do not
```

Counting one side alone cannot tell a deliberately formal register from an inconsistency. Matching is
on word boundaries: `it isn't` contains `it is`, and substring matching put contraction-using
sentences in the "spelled out" column.

### Eleven defects found by review (#94, #95, #96)

`codex` was pointed at the whole tree and reported nine. Every one was reproduced before being fixed,
and one was reproduced and then declined.

**Offsets were wrong after any emoji.** chaff covers non-prose with same-length spaces so offsets stay
aligned with the source; everything else rests on that. A `u`-flagged regex matches by code point, so
a surrogate pair became one space and the document shrank by one. The line table counted the same way.
Every finding after an emoji pointed one character off — and `emoji-density` had just made emoji-heavy
documents a likely target.

**Three things returned zero instead of failing.** An adapter could declare `pos: true`, return no
tokens, and quietly answer "no passives here" for all nine POS rules. An adapter with `apiVersion: 2`
loaded.

An L4 rule with a typo'd filter name fell through to whole-document. It sent the entire document to
the model, straight past the two-stage design that exists to prevent that.

**Four detection errors.** Predicate detection read past the comma, so `仕様は変更され、担当者が確認した。`
reported nothing. The most ordinary English acronym form, `Continuous Integration (CI)`, was not
recognised as an expansion. A conjunction between "was" and the participle broke passive detection.
One heading of each style was called "the minority".

One was left alone. `was fully and finally approved` is missed because the tagger labels `approved`
VBD rather than VBN; accepting VBD would make `The team was here and approved it` a passive. The
limitation is recorded where the next reader will find it.

A malformed rule file also used to crash without naming the file.

### Breaking

- Eleven more rules run without `--experimental`, so existing users see findings they did not before.
- `heading-echo` reports differently in both languages.
- All three packages move to 0.5.0; the adapters were at 0.3.0.

### Not in this release

`chaff test` has still never completed a round trip against a live API. Authentication, 401 and 429
are confirmed against the real service; the account had no credits.

## 0.4.0 — 2026-09-13

Three rules whose content **chaff does not hold**. It reads what the team wrote in `chaff.yaml` and
nothing else. Rules: 39 → 42, which completes the L1/L2 catalog.

📦 [`chaffjs@0.4.0`](https://www.npmjs.com/package/chaffjs/v/0.4.0)

`@chaffjs/lang-ja` and `@chaffjs/lang-en` stay at 0.3.0. Nothing in them changed, so they were not
republished.

### Rules the team writes (#77)

```yaml
jargon:            # words that only work inside
  - 横展開
  - 握る
  - 巻き取

required_sections: # headings this kind of document needs
  - リスク
  - 費用
```

```
1:1   error   「リスク、費用」の見出しがありません
5:1   warning 「横展開」は社内でしか通じないかもしれません（そういう語が 3 箇所）
```

Which words are internal, and which sections a proposal must have, differ by organisation.
**A tool that decides this for you gets switched off by everyone it decided wrong for.**

With nothing listed, these rules say nothing. They also never ask to be filled in: a linter that
nags about its own configuration is one more thing to ignore.

### Matching what people actually write

Teams list the dictionary form (`握る`). Documents contain the inflected one (`握った`). The first
implementation compared surfaces and matched neither, which the first run showed immediately.

Matching is now on the **surface or the lemma**. With part-of-speech available the inflected form is
caught; without it the surface still works. The rule therefore declares no capability requirement —
it degrades rather than disappearing.

Compound verbs stay out of reach. They split into morphemes, so the dictionary form is never present:

```
巻き取ります → 巻き[巻く] + 取り[取る]
```

A stem (`巻き取`) matches on the surface, and the rule's own `how_to_fix` says so. Someone who lists
a word that never fires can see why without reading the source.

### `required-sections` does not police wording

Matching is by substring, so `リスク` is satisfied by a heading called 「リスクと対策」. The team
decides which sections exist; how they are phrased belongs to the writer.

It is the only rule defaulting to `error`. Every other finding is a matter of taste; this one is a
decision the team already made and then did not keep.

The spec had this list living in genre packs, per language. That design is still in the spec,
alongside the reason it was not taken.

### `proper-noun-density` needed no dictionary

The spec called for an unknown-word rate, which is why the rule had been deferred. Part-of-speech
analysis arrived in 0.3.0, and counting `PROPN` turns out to be enough.

```
1000 語あたり 71 個の固有名詞があります（40 個まで）
```

A run of product and company names hides the shape of a sentence. It hides it from anyone who does
not already know the names, which is exactly what the author cannot see.

### Still open

`contraction-consistency` needs `Lexicon` to express a pair ("don't" ↔ "do not"). Widening that
contract can wait for a second rule that needs it.

`list-length-variance` stays dropped. Measured across 27 real bullet lists the coefficient of
variation runs 11–56% with a median of 21: **bullet lists are supposed to be uniform**. Lowering the
threshold until the rule went quiet would not have taught it anything.

`chaff test` has still never completed a round trip against a live API.

## 0.3.0 — 2026-09-13

The largest release so far. **25 rules become 39.** Part-of-speech analysis arrives with nothing to
install, thresholds follow the genre, and the LLM judge takes a second provider.

📦 [`chaffjs@0.3.0`](https://www.npmjs.com/package/chaffjs/v/0.3.0) ·
[`@chaffjs/lang-ja@0.3.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.3.0) ·
[`@chaffjs/lang-en@0.3.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.3.0)

### Part-of-speech, with nothing to install (#52)

The spec had put the Japanese dictionary behind an opt-in (`chaff setup`). It weighs 18 MB and the
budget said 15. The budget was removed, so the machinery that existed to satisfy it went too.

Four analysers were run on Node 24 before choosing. `lindera-js` is the smallest at 9.1 MB and still
had to go. It is a wasm-pack **bundler** target with no `main` or `exports`, so Node cannot resolve
it. `wink-pos-tagger` reports 0.14 MB on npm and pulls 13 MB through `wink-lexicon`. The package
figure alone would have picked the wrong one.

What survives the removal is the **time** budget, which is why capability and payment are separate:

```
capabilities.pos = true     what the adapter can do if asked
adapter.prepare()           what it costs. 2.2s, and only when a rule needs it
```

A lint with no such rule takes 0.22s; with them, 0.50s. A rule that cannot run says why rather than
reporting zero findings.

`agentless-passive` has **one rule definition for both languages**. Japanese れる/られる and English
be + past participle look nothing alike, but they hide the same thing: who acted. The adapter folds
that judgement into a UD feature (`Voice=Pass`), so the detector never learns a language.

The rule was wrong twice before it was right. It first flagged 14 spots in real documents, 10 of them
noise. A passive that modifies a noun ("開催される BootCamp") names a thing; it hides no actor.

The fix went into the core detector, and **English broke**. "No noun follows" is a fact about Japanese
word order; English runs the other way. Moving the judgement into the adapter made both correct.

### Fourteen L1/L2 rules, and three that were measured and dropped (#72, #73, #74)

| layer | rules |
| --- | --- |
| L1 structure | `max-paragraph-length` `paragraph-length-variance` `section-length-uniformity` `rule-of-three` `preamble-length` |
| L1 signals | `ngram-repetition` `emoji-density` `undefined-acronym` `concrete-evidence-density` |
| L2 lexicon | `excessive-hedging` `cushion-phrase-density` `unqualified-superlative` `repeated-conjunction` `ai-tell` |

`list-length-variance` was measured across 27 real bullet lists: coefficient of variation median 21%,
range 11–56. The first threshold flagged **more than half of what humans wrote**. Bullet lists are
supposed to be uniform — that is what a list is for. Lowering the threshold until it went quiet would
have silenced the rule without teaching it to tell good writing from bad. Dropped, with the numbers.

`contraction-consistency` needs to know "don't" and "do not" are one word in two registers. `Lexicon`
holds `{pattern, weight}` and cannot express a pair; widening the contract can wait for a second rule
that needs it.

`ai-tell` is the first rule to use `weight`. Each phrase is ordinary alone, so only the sum is
reported. Both the message and the rationale say it is never a verdict on its own.

### Japanese and English L3 (#57, #58, #59)

Nine Japanese rules and five English ones. The first three Japanese rules were reported as unshippable
and then shipped, because two of the three diagnoses were wrong.

"Nested の cannot be told from parallel の without dependency parsing" was false: **punctuation
separates them**. The first implementation collected particles and ignored the commas between them.

```
3  弊社の新製品の販売の計画                            fires
1  サービスの運営や、ドキュメントの作成、イベントの運営   does not
```

"Where 体言止め is acceptable is a matter of taste" was also too strong. The false positives were
dependent nouns (名詞,非自立) — 「回るのか。」 is a question, not a noun-ending sentence — and that is
decided mechanically.

What remained was not about the rules at all. Things that parse as paragraphs are not always
sentences: a bare name under a heading, a citation line, a title. `no-mixed-desumasu` reported exactly
three false positives in one document, and that document held exactly three fragments. "Is this a
sentence" now lives in one file, because writing it per rule means one definition of "not prose" per
rule.

English rules avoid taking sides where style guides disagree: `title-case-consistency` and
`oxford-comma-consistency` only ask whether one document is consistent with itself.

### Thresholds follow the genre (#60)

```
business/email   warning この文は 76 文字あります（70 文字まで）
blog/tech        0 findings
blog/essay       0 findings
```

The same sentence. The spec put these numbers in profile files. They went next to the rule instead,
because a threshold separated from its rationale is a number that drifts.

`explain` and `rules --json` both say when a value came from the genre. Showing the default would make
a correct setting look broken, and `rules --json` is what an AI reads to write the config.

### `ai_backend` — Anthropic or OpenAI (#64)

```yaml
ai_backend: openai
ai_model: gpt-5
```

What differs between providers is the envelope. The JSON schema producing `{violated, confidence,
reason}` is shared, because a verdict that changes shape when you change vendor is a verdict that
changes meaning. Both shapes were read out of the installed SDK types rather than recalled.

**A Claude subscription does not work here.** The SDK resolves an API key, an auth token, a Console
OAuth profile, or OIDC federation. Claude Code's credentials live in `~/.claude` and are none of those.

Driving the `claude` CLI as the judge was measured, not assumed. **46,906 tokens for one verdict**,
because Claude Code carries its own system prompt and tool definitions into every call. Roughly a
hundred times the API path.

### `.env`, and telling apart three ways of failing (#67, #68)

Keys can live in `.env`, read through Node's own loader with no dependency. **The shell still wins**,
so a different key can be tried without editing anything.

Both fixes in this area came from running against a live API, and neither was reachable from a stub.

A key that is present but rejected used to report "no credentials found", sending the reader back to
set a key they had already set. A 429 used to arrive as a Node stack trace. Only 401 was caught, so
"you have no credits remaining" came out as a core dump. Failures are sorted into auth / quota /
other, each saying what to do next. The provider's own text is passed through, because translating it
would drop the billing URL.

`.env` was also not in `.gitignore`, and neither was `.env~`, which held a real key.

### `--dry-run` and `look_at` (#61, #62)

```
doc.md   全 6 文のうち 5 箇所を送ります（API は呼んでいません）

      1 箇所  リスクが書かれていない  （機械で絞り込み済み）
      2 箇所  依頼には期限と担当がある  （「お願いします」 「ご確認ください」 を含む文）
      1 箇所  議事録に決定事項がある  （絞り込めず全文）
```

Never sending the whole document has been a principle since 0.1.0. This is the first release where it
can be verified, and **without an API key**.

Until now `look_at` was prose that nothing could act on, so every user-written check sent the whole
document. Writers quote the words they mean, so the quotes are the filter — no model, no dialogue,
nothing inferred. What cannot be narrowed still goes whole, and the output says so with the fix on the
next line.

### Fixed

`**` was never masked. The analyser read `**。` as one noun, the sentence lost its terminator and
swallowed the next one. Emphasis markers are covered now; the emphasised words stay.
Findings on the example corpus fell from 19 to 18.

`bold-density` rose instead. 18 bold spans had been adding 72 characters of markup to their own
denominator.

`isClosed` had no ASCII period, so **no English sentence was ever "finished"**. Written for the
Japanese rules and never exercised in English, it surfaced when an English rule shipped and fired
nothing.

`repeated-sentence-head` compared six characters in every language, so English output quoted
`"Wecont"`. It compares three words where the unit is words, which also removed a false positive on a
URL.

A malformed rule file crashed without naming the file. `:::` directives (Zenn, Docusaurus, VitePress)
counted as prose.

### Breaking

- Runtime dependencies grow by about 40 MB. The spec's size budget is gone; the time budget stays,
  which is why the dictionary loads only when a rule needs it.
- `repeated-sentence-head` reports differently in English.
- `bold-density` counts more on heavily emphasised text.
- `docs/` was already `technical/readme` as of 0.2.0; no genre changes in this release.

### Not in this release

`chaff test` has still never completed a round trip against a live API. Authentication, 401 and 429
are confirmed against the real service, but the account had no credits. Tracked separately.
`internal-jargon`, `proper-noun-density` and `required-sections` each need machinery that does not
exist yet.

## 0.2.0 — 2026-09-12

Calibration. 0.0.1 and 0.1.0 built the rules; this release measures whether they are right, against
real published documents. On a corpus of 8 real articles (1525 lines), findings went from **63 to
17**. Every one of the 46 that disappeared was a false positive.

📦 [`chaffjs@0.2.0`](https://www.npmjs.com/package/chaffjs/v/0.2.0) ·
[`@chaffjs/lang-ja@0.2.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.2.0) ·
[`@chaffjs/lang-en@0.2.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.2.0)

### Bold in tables and headings is not emphasis (#38)

Found by running the published 0.1.0 on chaff's own specifications. A table whose first column is
bold labels was reported as "3 bold spans in this section (2 allowed)".

The rule's own rationale — bold stops the reader's eye, so using it everywhere stops nothing — does
not apply to a table cell label. Bold inside headings and code blocks is excluded for the same
reason. On the specs this alone cut findings from 14 to 1.

Still reported, and deliberately: a list whose items open with a bold lead-in. That one is a matter
of taste, and the answer to it is `relax`, not a change to the rule.

### `examples/` — real documents in the repository (#40)

Building rules against invented examples means the false positives are found by users. Eight
published documents now live in the repository: three Japanese technical articles and two English
ones from zenn.dev/singularity, three organisational documents from singularitysociety.org.

```bash
yarn example              # compact
yarn example:friendly     # the default output
```

CI runs them on every push. It never fails on the number of findings, because prose is a matter of
taste. It fails only when chaff does not finish, judged by whether the summary line appears.

`by_path` was implemented in the same PR because splitting the examples into three genres required
it. It had been in the spec since the beginning and was never built.

```yaml
by_path:
  - files: ["business/**/*.md"]
    genre: business/report
  - files: ["blog-en/**/*.md"]
    language: en
```

Later entries win. Globs are matched relative to the config file, so the result does not depend on
the directory the command is run from. The first bug in it: `**/` has to match **zero** directories,
or `docs/**/*.md` misses `docs/a.md`.

### `chaff eval` — thresholds measured against your own writing (#42)

Default thresholds are a general guess. Whether they fit a particular team's writing is a question
that has to be measured, and #40 supplied the corpus to measure against.

```
  太字の使いすぎ   (bold-density)

        17     2 文書 ( 66.7%)   指摘   2 件   1万字あたり 0.8
        20     1 文書 ( 33.3%)   指摘   1 件   1万字あたり 0.4  ← 現在
        25     0 文書 (  0.0%)   指摘   0 件   1万字あたり 0.0  ← 推奨
```

The standard applied is spec §21's own. The corpus is writing a human wrote and published, so a rule
that fires across it has a threshold that does not match reality. The target is a hit rate below 5%.

It **never rewrites the config**. A calibration is an answer about one corpus, not a truth — the
proposal is printed and the decision stays with the person.

It earned its place the day it landed. It reported that `bold-density` missed the target *at every
threshold*, and that the rule itself was likely wrong. Which it was:

### `bold-density` counts density, not occurrences (#44)

```
  1095 chars / 2 bold   →  "few" by count      actually 1 per 548 chars (sparse)
   557 chars / 9 bold   →  "many" by count     actually 1 per  62 chars (dense)
```

Counting per section means a long section is always guilty — the opposite of what the reader
perceives. The rule had been named `bold-density` from the start; the implementation was the thing
that was wrong.

It now measures spans per 1000 characters (`strict 10 / normal 20 / relaxed 40`). Sections under 200
characters are not measured at all, because 1 span in 43 characters computes to "23 per 1000" and the
density becomes noise. Findings on the corpus: 32 → 1.

### Sentence length measured as the reader reads it (#46)

`max-sentence-length` was 38 of 44 findings on the corpus. Reading them showed most were not long
sentences at all. Three separate causes:

**Masked whitespace was counted.** Non-prose is covered with spaces of the same length, so that
offsets stay aligned. Counting those spaces made a sentence holding one URL measure 245 characters.
The reader reads 104. The measurement lived in four call sites and is now in `measure.ts`.

**Fragments were merged across line breaks.** The merge exists to close mis-splits *within* a line
(`Dr. 田中`). Crossing a line break joined the English and the Japanese halves of a blockquote into
one 134-character "sentence".

**Blockquotes were counted as the writer's own prose.** They are masked now, alongside code and
tables. chaff can say "split this in two", and nobody can do that to a quotation. Pointing at text
the writer cannot change leaves them nowhere to go. The longest "sentences" in the corpus were
English quotations measured against the Japanese threshold.

Findings: 44 → 17, `max-sentence-length` 38 → 10. What remains is 104–128 characters and genuinely
long.

### `technical` — a specification is not a blog post (#47)

chaff's own specs were detected as `blog/tech`. The original nlh spec had a `technical` profile;
chaff had only business and blog.

A spec or a README is written to prevent misunderstanding, not to be read for pleasure. It needs no
hook, no closing and no rhythm: `padded-intro`, `closing-cliche`, `sentence-rhythm` and
`empty-conclusion` do not run. `max-sentence-length`, `heading-echo`, `bold-density`,
`empty-intensifier` and `repeated-sentence-head` do. Ambiguity is worse in a specification than
anywhere else.

<!-- stet: empty-intensifier — quoting the phrase the rule catches -->

And "extremely important" in a spec is emptier than it is in an article.

Detected from `README.md`, `*-spec.md`, `spec/` and `docs/`.

### Breaking

- `docs/` is detected as `technical/readme` instead of `blog/tech`. A team keeping user-facing
  articles in `docs/` will find the blog rules stop running there.
- `bold-density` thresholds changed meaning: occurrences per section → spans per 1000 characters.
  Any numeric value set by hand has to be re-read.

### Not in this release

Per-genre thresholds are still missing. Genre selects only *which* rules run, not their numbers,
where spec §9 gives a profile its own thresholds. Also absent: L3 part-of-speech rules, and the
conversion of `checks.yaml`'s natural-language `look_at` into a real candidate filter.

## 0.1.0 — 2026-09-12

`chaff test` — the half of the tool that reads meaning. 0.0.1 could only measure what a machine can
count; this release adds checks that require reading the text, judged by Claude.

📦 [`chaffjs@0.1.0`](https://www.npmjs.com/package/chaffjs/v/0.1.0) ·
[`@chaffjs/lang-ja@0.1.0`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.1.0) ·
[`@chaffjs/lang-en@0.1.0`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.1.0)

### The semantic layer (#34)

Three built-in rules, plus `checks.yaml` for checks written in plain language.

| rule | what it checks |
| --- | --- |
| `risk-disclosure` | a proposal states its risks |
| `empty-conclusion` | the closing adds something beyond a summary of the body |
| `unsourced-number` | a number claiming an effect carries its basis |

Output separates the two kinds of judgement under their own headings. A reader who does not know a
finding can move between runs will be whipsawed by a false positive. Only AI findings carry a
confidence figure, and each one names two ways out: silence this spot, or relax the rule.

### The whole document is never sent

Two stages. A deterministic filter narrows the text first; only what survives is read. **An L4 rule
without a filter cannot be registered** — without that constraint every article would cost a
full-document read.

`risk-disclosure` is skipped entirely when a heading already names risk. `empty-conclusion` only
fires when the last section contains no number, code or link. `unsourced-number` only fires when a
number and an effect verb share a sentence carrying no basis.

The first test to fail while building that filter is the reason the design exists:

```
Headcount fell 40% after adoption (Apr–Jun 2026, year over year).
```

The sentence carries its basis and was still being queued for the model — "year over year" was not
recognised as evidence. Catching that is exactly what stage one is for.

Identical questions hit `.chaff-cache/` on the second run, so repeated CI runs cost nothing.

### Credentials are checked before the call, not after

With no credentials the SDK throws a plain `Error` — not `AuthenticationError`, not `APIError` — so
the failure cannot be identified by type afterwards. chaff now checks the documented resolution order
first (`ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, identity tokens, the `ant auth login` profile).
Looking only at `ANTHROPIC_API_KEY` would tell someone who authenticated with `ant auth login` that
they have no key.

### The verdict shape is fixed

`output_config.format` constrains the response to `{violated, confidence, reason}`; free text is
never parsed after the fact. Findings below the confidence threshold (0.7 by default) drop to `info`.
The system prompt says: when in doubt, do not flag — a false positive costs more than a miss.

### Fixed

`chaff lint` claimed "no detector" for semantic rules. It now says they run under `chaff test`.

Two regexes were rewritten: `\d+\s*(?:%|倍|…)` backtracks on `\s*`, and the evidence-marker
alternation exceeded the complexity limit — it is a word list now.

### Note

Runtime dependencies grew from 2.6 MB to 11.8 MB (the Anthropic SDK), still inside the 15 MB budget
the spec sets for `npx`.

### Not in this release

L3 (part-of-speech rules) and `eval` (threshold calibration against a corpus) are absent. So is the
conversion of `checks.yaml`'s natural-language `look_at` into an actual filter, so user checks
currently pass the whole document.

## 0.0.1 — 2026-09-12

First release. `npx chaffjs article.md` finds what is hard to read, with no install, no API key and
no language flag — and never rewrites the text.

📦 [`chaffjs@0.0.1`](https://www.npmjs.com/package/chaffjs/v/0.0.1) ·
[`@chaffjs/lang-ja@0.0.1`](https://www.npmjs.com/package/@chaffjs/lang-ja/v/0.0.1) ·
[`@chaffjs/lang-en@0.0.1`](https://www.npmjs.com/package/@chaffjs/lang-en/v/0.0.1)

### The monorepo and the language adapters (#8)

`text/` became a yarn workspaces root alongside `coding/`, which holds scoria. CI is scoped by
`paths:` and `working-directory:`, so a change to one project does not run the other's gates.

The first real code was the sentence splitting, because `sentence-rhythm` and `max-sentence-length`
take sentence length as input and a bad split moves the metric directly. English needs no help from
`sentence-splitter`: `Dr.`, `e.g.`, `U.S.` and `$3.50` are all handled. Japanese is broken by the
same library, which treats `.` as a terminator and splits `、Dr. 田中は` in two. The `AbbrMarker`
option does not fix it, because the cause is not abbreviation protection. Japanese sentences end in
`。！？`, so the adapter joins any fragment that does not.

Cross-package imports are types only. Adapters do not depend on chaff's values and run on their own.

### The MVP: lint that works with no configuration (#16)

Five L1 rules, the four-word model, the non-engineer output format, `--compact`, `chaff rules --json`
for handing the current state to an AI, and comment-preserving write-back of `chaff.yaml`.

Non-prose is not cut out of the document — it is **covered with spaces of the same length**. Offsets
stay aligned with the original text, so line numbers and quoted excerpts remain exact.

Three things were found by building it:

- Splitting sentences across the whole document let a line without a full stop swallow a masked
  table and code block up to the next one. The specs produced a 954-character "sentence". Sentences
  are now split per paragraph, a boundary a sentence cannot cross.
- `heading-echo` cannot be measured with a Jaccard coefficient. A sentence that contains the whole
  heading and then continues scores 44% simply because it is longer, which misses the most typical
  repetition. Containment scores it 100%. The spec was corrected to match (#22).
- Genre detection fired on documents that merely *mention* 決定事項. It now looks at headings and
  line starts only.

### Directories, `init` and `explain` (#18)

One file at a time is not enough for a real repository. `chaff .`, `chaff docs/ README.md`, globs.
`node_modules`, `dist`, `build` and `coverage` are skipped. **Zero matched files is a failure** — a
run that silently checks nothing keeps CI green while verifying nothing.

`explain` exists because the default output says "relax this rule" while offering no way to read what
the rule is for.

### Locale-independent ordering (#20)

`localeCompare` without an explicit locale follows the machine's default, so Windows CI ordered
`one.md` before `README.md` and the suite failed. Finding order reaches CI logs and the baseline
file; it must not move between machines. The locale is now pinned, the assertion compares sets, and
a separate test asserts that output order does not depend on input order.

### Answering a finding: `stet`, `baseline`, `suppressions` (#21)

Of the three ways to answer a finding, the second was missing. A finding that is right in general but
deliberate in one spot then leaves only "switch the rule off". That accumulates until the whole tool
is ignored.

```markdown
<!-- stet: bold-density — a glossary, so the bold is deliberate -->
<!-- stet-section: bold-density — the list below -->
<!-- stet-file: ai-tell, rule-of-three — heavy quoting -->
```

Suppression applies forward only; reaching backwards would silently widen what it covers.

`baseline` shelves what already exists so a repository with hundreds of articles can adopt the tool
without fixing everything first. Findings are identified by content hash rather than line number, so
adding a paragraph does not unshelve them.

`suppressions` is the bridge from the second answer to the third. Silencing the same rule five times
means the standard, not the text, is what does not fit.

### L2: the lexicon layer (#23)

`empty-intensifier`, `padded-intro` and `closing-cliche`. The detector is shared; only the lexicon is
per-language.

This validated the four-layer model. The spec had set it as a checkpoint: if adding a second adapter
requires changing the genre packs, the split is wrong. The same three rules ran in English with no
change to the rule definitions or the detector — only the lexicon was swapped.

`where` narrows the scope, because the same phrase means different things in different places.
A closing cliche in the middle of a piece is just an ordinary connective.

### `--watch` (#24)

Reprinting every finding on each save makes it impossible to see what changed. Only the difference is
printed. When one rule loses a finding and another gains one, the total is unchanged. Marking that as
an improvement would be a lie, so the check mark appears only when the count falls.

### Publishing (#25, #26, #29)

`@chaff` has belonged to another user since 2019, and npm rejects the unscoped name `chaff` as too
close to `chai`, `chalk` and `charm`. The package is `chaffjs`; the binary is still `chaff`, since
the two names are independent.

Official adapters live under `@chaffjs/`, third-party ones under `chaff-lang-*` — the same split as
`@typescript-eslint/*` and `eslint-plugin-*`. The scope protects the name; the unscoped prefix keeps
the ecosystem open, which is the whole reason adapters are separate packages.

The adapters are dependencies of `chaffjs` rather than being fetched at runtime. The spec describes
lazy resolution, but until that exists an adapter missing from the dependency tree makes the
published CLI fail on startup.

### Not in this release

L3 (part-of-speech rules), L4 (meaning-based checks via an LLM and `checks.yaml`), `eval`, and corpus
calibration. `sentence-rhythm` ships as experimental and off by default: "AI-written articles have
uniform sentence length" is still an untested hypothesis.
