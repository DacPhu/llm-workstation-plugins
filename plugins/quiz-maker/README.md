# quiz-maker

Turns notes, files or a topic into a multiple-choice quiz, in a spreadsheet that fits Kahoot's import template.

## Use it

Ask for a quiz in your own words, or type:

```
/quiz-maker:make chapter-3.md, 12 questions
```

Claude shows you the questions with their answers, and saves them as `quiz.csv` in the folder you work in.

It makes quizzes and never answers one. Ask it for the answers to a quiz or a test you are taking, live or not, and it
says no.

## Bring it into Kahoot

1. Download the spreadsheet template that Kahoot offers where you import questions.
2. Open `quiz.csv` in a spreadsheet, and copy every row but the first. If it all lands in one column, use the program's
   own import, with the comma as the separator.
3. In the template, paste them from the first cell under **Question**, over its example. That is the second column: the
   first only numbers the rows.
4. Save the template as `.xlsx`, and import it.

Questions keep to 95 characters and answers to 60, so that they fit.

## What it runs

Nothing. It is a skill: Claude reads what you name and writes one file.

Kahoot! is a trademark of Kahoot! AS, which didn't make this plugin and doesn't endorse it.
