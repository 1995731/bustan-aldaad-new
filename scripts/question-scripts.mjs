import {skills,bookCloze,games} from '../content/activities.js';
import {lessonNotes} from '../content/lesson-notes.js';
import {handwritingTasks,forms} from '../content/assessment.js';
import {films} from '../content/films.js';
import {tasks} from '../content/challenges.js';
import {speechFor,written,blanks} from '../content/question-text.js';
import fs from 'node:fs';
const texts=new Set();
function add(q){texts.add(speechFor(q))}
for(const [id,[,prompt,answers]] of Object.entries(films)){
 add({prompt,answers});add(lessonNotes[id].reflection);
 tasks[id].forEach(add);
 if(id!=='handwriting') skills[id].questions.forEach(add);
}
add(skills.comprehension.questions[2]);
for(const form of Object.values(forms))Object.values(form).flat().forEach(add);
Object.values(handwritingTasks).flat().map(written).forEach(add);
add(blanks(bookCloze));
console.log('station',texts.size,[...texts].join('').length);
for(const game of Object.values(games))game.questions.forEach(add);
// Keep IDs stable so an existing recording is never reassigned to another text.
const file='content/question-scripts.json';
const previous=fs.existsSync(file)? JSON.parse(fs.readFileSync(file,'utf8')):{};
const ids=new Map(Object.entries(previous).map(([key,text])=>[text,key]));
let last=Math.max(0,...Object.keys(previous).map(key=>Number(key.slice(4))));
const dict=Object.fromEntries([...texts].map(t=>[ids.get(t)??'ask-'+String(++last).padStart(3,'0'),t]));
fs.writeFileSync('content/question-scripts.json',JSON.stringify(dict,null,2)+'\n');
console.log('total',texts.size,[...texts].join('').length)
