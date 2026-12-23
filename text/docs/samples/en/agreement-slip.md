<!-- chaff-sample
rule: agreement-slip
genre: business/email
file: booking-email.md
-->

# Words that do not agree (`agreement-slip`)

**Where it helps:** emails, release notes, announcements. Any text that was rewritten in a hurry, by a person or by an AI asked to change one word.

## Original

```markdown chaff-before
Subject: Booking app update on Thursday

Hi everyone,

These new version of the room booking app goes live on Thursday morning.
It brings a significant changes in repeat bookings: a weekly booking now ends after twelve weeks.
Renew it if you need the room for longer.

Your bookings stay as they are, and you will get a reminder a week before one ends.

Thanks,
Priya
```

## What chaff says

```text chaff-output
$ npx chaffjs --no-guide --genre business/email booking-email.md

booking-email.md   business/email · English   genre from --genre

─── line 5 ───────────────────────────────────────────────────

    These new version of the room booking app goes live on Thursday morning.

  ⚠  Words that do not agree

     "These new version" mixes singular and plural
     A determiner and a noun that differ in number ("a significant changes", "these new version"), a possessive where the subject belongs ("Your can check"), two determiners in a row ("the some roads"), a noun where a second verb belongs ("to watch and photography wildlife"), a verb not in its plain form after a modal ("will sent"), a verb that agrees with the plural after "one of" ("one of the rules need"), "able" with no "to" before its verb ("are able identify"), an irregular past form after "have", "did" or "to" ("had went", "did went", "to went"), "of" after a number word before a noun without "the" ("a few million of jobs"), a singular verb after a plural subject ("Graduation criteria is"), a set phrase without its "the" ("in absence of a patch"), "of" left after a deadline ("no later than 30 days of the start date"), a comma between a subject and its modal ("Each party, may end"), a comma right after "and" that nothing closes ("Python and, Django."), "both" before three things ("both the office, the shops, and the depot"), two sentences joined by commas around "however" ("Growth was slow, however, it is rising"), one item of a run-in list with no semicolon before it while the others have one ("(iii) to help us (iv) to train users"), or an example opened by a comma after the subject and never closed ("Some shops, such as the bakery have closed"), is left over from an edit that fixed one word and not the other. The reader stumbles, and the document looks rushed. Only forms with one reading are counted; nouns spelled alike in both numbers ("series", "data"), a word right after "this" or "these" (which can stand alone), and nouns that modify another noun ("a sales team") are not.

     → Make the determiner and the noun agree ("a significant change" or "significant changes"). For a possessive, write the subject you meant ("Your can" becomes "You can", "their will" becomes "they will"). For two determiners in a row, drop one ("the some roads" becomes "some roads", or "that some roads" if that was meant). For a noun where a verb belongs, write the verb ("photography" becomes "photograph"). After a modal, write the plain verb ("will sent" becomes "will send" or "will be sent"). With "one of" or "each of" as the subject, make the verb singular ("one of the rules need" becomes "one of the rules needs"). After "able", add "to" ("are able identify" becomes "are able to identify"). After "have", write the past participle ("had went" becomes "had gone"); after "did" or "to", the plain form ("did went" becomes "did go", "to went" becomes "to go"). After a number word, drop "of" before a noun without "the" ("a few million of jobs" becomes "a few million jobs"). After a plural subject, write a plural verb ("criteria is" becomes "criteria are"). Give a set phrase its "the" ("in absence of" becomes "in the absence of"). After a deadline, write "after" for "of" ("no later than 30 days of" becomes "no later than 30 days after"). Drop a comma between a subject and its modal ("Each party, may" becomes "Each party may"). Drop a comma right after "and" ("Python and, Django" becomes "Python and Django"). Before three things, drop "both" ("both the office, the shops, and the depot" becomes "the office, the shops, and the depot"). Between two sentences, put a full stop or a semicolon before "however" ("slow, however, it" becomes "slow; however, it"). Before a run-in item, add the semicolon the other items have ("us (iv)" becomes "us; (iv)"). Close an example before the verb ("such as the bakery have" becomes "such as the bakery, have").

     Relax this rule:  npx chaffjs relax agreement-slip


─── line 6 ───────────────────────────────────────────────────

    It brings a significant changes in repeat bookings: a weekly booking now ends after twelve weeks.

  ⚠  Words that do not agree

     "a significant changes" mixes singular and plural
     A determiner and a noun that differ in number ("a significant changes", "these new version"), a possessive where the subject belongs ("Your can check"), two determiners in a row ("the some roads"), a noun where a second verb belongs ("to watch and photography wildlife"), a verb not in its plain form after a modal ("will sent"), a verb that agrees with the plural after "one of" ("one of the rules need"), "able" with no "to" before its verb ("are able identify"), an irregular past form after "have", "did" or "to" ("had went", "did went", "to went"), "of" after a number word before a noun without "the" ("a few million of jobs"), a singular verb after a plural subject ("Graduation criteria is"), a set phrase without its "the" ("in absence of a patch"), "of" left after a deadline ("no later than 30 days of the start date"), a comma between a subject and its modal ("Each party, may end"), a comma right after "and" that nothing closes ("Python and, Django."), "both" before three things ("both the office, the shops, and the depot"), two sentences joined by commas around "however" ("Growth was slow, however, it is rising"), one item of a run-in list with no semicolon before it while the others have one ("(iii) to help us (iv) to train users"), or an example opened by a comma after the subject and never closed ("Some shops, such as the bakery have closed"), is left over from an edit that fixed one word and not the other. The reader stumbles, and the document looks rushed. Only forms with one reading are counted; nouns spelled alike in both numbers ("series", "data"), a word right after "this" or "these" (which can stand alone), and nouns that modify another noun ("a sales team") are not.

     → Make the determiner and the noun agree ("a significant change" or "significant changes"). For a possessive, write the subject you meant ("Your can" becomes "You can", "their will" becomes "they will"). For two determiners in a row, drop one ("the some roads" becomes "some roads", or "that some roads" if that was meant). For a noun where a verb belongs, write the verb ("photography" becomes "photograph"). After a modal, write the plain verb ("will sent" becomes "will send" or "will be sent"). With "one of" or "each of" as the subject, make the verb singular ("one of the rules need" becomes "one of the rules needs"). After "able", add "to" ("are able identify" becomes "are able to identify"). After "have", write the past participle ("had went" becomes "had gone"); after "did" or "to", the plain form ("did went" becomes "did go", "to went" becomes "to go"). After a number word, drop "of" before a noun without "the" ("a few million of jobs" becomes "a few million jobs"). After a plural subject, write a plural verb ("criteria is" becomes "criteria are"). Give a set phrase its "the" ("in absence of" becomes "in the absence of"). After a deadline, write "after" for "of" ("no later than 30 days of" becomes "no later than 30 days after"). Drop a comma between a subject and its modal ("Each party, may" becomes "Each party may"). Drop a comma right after "and" ("Python and, Django" becomes "Python and Django"). Before three things, drop "both" ("both the office, the shops, and the depot" becomes "the office, the shops, and the depot"). Between two sentences, put a full stop or a semicolon before "however" ("slow, however, it" becomes "slow; however, it"). Before a run-in item, add the semicolon the other items have ("us (iv)" becomes "us; (iv)"). Close an example before the verb ("such as the bakery have" becomes "such as the bakery, have").

     Relax this rule:  npx chaffjs relax agreement-slip


────────────────────────────────────────────────────────────

  2 warnings   All judged by machine
              (the same text gives the same result every time)

  The text was not changed. Fixing it is the writer's job.
```

## Corrected

```markdown chaff-after
Subject: Booking app update on Thursday

Hi everyone,

The new version of the room booking app goes live on Thursday morning.
It brings a significant change in repeat bookings: a weekly booking now ends after twelve weeks.
Renew it if you need the room for longer.

Your bookings stay as they are, and you will get a reminder a week before one ends.

Thanks,
Priya
```

## How it was fixed

Both slips are what an edit leaves behind.
The draft once said "These new features" and "significant changes"; one word was changed and its partner was not.
A reader trips on "These new version", and the note about repeat bookings, the part people need to act on, starts to look careless.

The fix makes each pair agree: "The new version" and "a significant change".
Only those words changed.

## Settings

At `normal` a finding is a warning; `strict` makes it an error and `relaxed` a note.
None of them changes what is found, only how loudly it is marked.

chaff counts only forms with one reading.
A noun spelled alike in both numbers ("series", "data"), a word right after "this" or "these", and a noun that modifies another noun ("a sales team") are not reported.

```yaml chaff-settings
rules:
  agreement-slip: relaxed
```

The rule does not run on fiction, poetry, plays or speech transcripts, where the words belong to a voice.

```text chaff-explain
$ npx chaffjs explain agreement-slip --genre business/email

  Words that do not agree   (agreement-slip)

  A determiner and a noun that differ in number ("a significant changes", "these new version"), a possessive where the subject belongs ("Your can check"), two determiners in a row ("the some roads"), a noun where a second verb belongs ("to watch and photography wildlife"), a verb not in its plain form after a modal ("will sent"), a verb that agrees with the plural after "one of" ("one of the rules need"), "able" with no "to" before its verb ("are able identify"), an irregular past form after "have", "did" or "to" ("had went", "did went", "to went"), "of" after a number word before a noun without "the" ("a few million of jobs"), a singular verb after a plural subject ("Graduation criteria is"), a set phrase without its "the" ("in absence of a patch"), "of" left after a deadline ("no later than 30 days of the start date"), a comma between a subject and its modal ("Each party, may end"), a comma right after "and" that nothing closes ("Python and, Django."), "both" before three things ("both the office, the shops, and the depot"), two sentences joined by commas around "however" ("Growth was slow, however, it is rising"), one item of a run-in list with no semicolon before it while the others have one ("(iii) to help us (iv) to train users"), or an example opened by a comma after the subject and never closed ("Some shops, such as the bakery have closed"), is left over from an edit that fixed one word and not the other. The reader stumbles, and the document looks rushed. Only forms with one reading are counted; nouns spelled alike in both numbers ("series", "data"), a word right after "this" or "these" (which can stand alone), and nouns that modify another noun ("a sales team") are not.

  How to fix: Make the determiner and the noun agree ("a significant change" or "significant changes"). For a possessive, write the subject you meant ("Your can" becomes "You can", "their will" becomes "they will"). For two determiners in a row, drop one ("the some roads" becomes "some roads", or "that some roads" if that was meant). For a noun where a verb belongs, write the verb ("photography" becomes "photograph"). After a modal, write the plain verb ("will sent" becomes "will send" or "will be sent"). With "one of" or "each of" as the subject, make the verb singular ("one of the rules need" becomes "one of the rules needs"). After "able", add "to" ("are able identify" becomes "are able to identify"). After "have", write the past participle ("had went" becomes "had gone"); after "did" or "to", the plain form ("did went" becomes "did go", "to went" becomes "to go"). After a number word, drop "of" before a noun without "the" ("a few million of jobs" becomes "a few million jobs"). After a plural subject, write a plural verb ("criteria is" becomes "criteria are"). Give a set phrase its "the" ("in absence of" becomes "in the absence of"). After a deadline, write "after" for "of" ("no later than 30 days of" becomes "no later than 30 days after"). Drop a comma between a subject and its modal ("Each party, may" becomes "Each party may"). Drop a comma right after "and" ("Python and, Django" becomes "Python and Django"). Before three things, drop "both" ("both the office, the shops, and the depot" becomes "the office, the shops, and the depot"). Between two sentences, put a full stop or a semicolon before "however" ("slow, however, it" becomes "slow; however, it"). Before a run-in item, add the semicolon the other items have ("us (iv)" becomes "us; (iv)"). Close an example before the verb ("such as the bakery have" becomes "such as the bakery, have").

  Levels (there is no limit to count to; a level sets how a finding is marked):
    strict   error
  → normal   warning
    relaxed  note
    off      not checked

  Now: normal.

  Change it:  npx chaffjs relax agreement-slip --why "reason"
```

[All samples](README.md)
