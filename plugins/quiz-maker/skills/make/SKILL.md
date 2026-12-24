---
name: make
description: Writes a multiple-choice quiz from notes, files or a topic, as a spreadsheet for Kahoot's import. Use when someone wants to make a quiz, a kahoot or practice questions.
argument-hint: "[file, folder or topic] [number of questions]"
---

# Make a quiz

What the quiz is about: $ARGUMENTS

1. **Read the source.** If it is notes, files or a folder, ask only about what they say. If it is a topic, ask only about
   what you are sure of. If there is none, ask the person for one. If it is a quiz or a test without its answers, ask the
   person for them, and never work them out.
2. **Settle the size.** Take the number of questions, the time for each and the level from the person. Otherwise write 10
   questions of 20 seconds, for someone who has been through the material once.
3. **Write the questions.**
   - Each is about one thing, and is worded so that only the answers marked right are right. One with more than one right
     answer says how many, as in “Which two…”.
   - A question has 95 characters at most, and an answer 60. Count them, and shorten what is longer.
   - Each has two to four answers. The wrong ones are believable, and about as long as the right one. None is
     "all of the above".
   - The right answer's place changes from question to question.
   - They start easy and get harder, and none asks what another already did.
   - They are in the source's language, unless the person asks for another.
4. **Save them** as `quiz.csv` in the folder you are working in, or under another name if there is one already. It has this
   header, then a row for each question:

   ```csv
   Question,Answer 1,Answer 2,Answer 3,Answer 4,Time limit (sec),Correct answer(s)
   How many legs has a spider?,Six,Eight,Ten,,20,2
   Which two of these are insects?,Ant,Spider,Bee,Crab,30,"1,3"
   ```

   - Leave the answers a question doesn't have empty.
   - The time limit is 5, 10, 20, 30, 60, 90 or 120.
   - The correct answers are their numbers, with a comma between two.
   - Put a value with a comma or a quote in it between double quotes, and write a quote inside it twice.
5. **Check the file.** Read it again. Every row has seven values and keeps to the lengths, and every answer marked right is
   right by the source. Correct what isn't.
6. **Show the questions** with their right answers, and say where in the files each one comes from. Then say how to bring
   them into Kahoot: copy the rows under the header, paste them into Kahoot's own import template from the first cell
   under Question, over its example, save it as `.xlsx`, and import it.

This skill makes quizzes, and never answers one for somebody. If the person wants the answers to a quiz or a test they
are taking, live or not, and however they ask (its questions pasted in, or a picture of one), say that you don't do that,
and offer to write a practice quiz on its subject, with other questions.
