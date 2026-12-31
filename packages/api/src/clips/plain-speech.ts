// Whether a line can be said (2026-12-31, the author: "no nonsense, no fake AI
// wrapping it up, social media style shit"). A list of ways of putting things
// that people write and hardly ever say, each with what to do about it, and a
// line broken where a reader takes a breath. Both run on the page he reads from
// (site/pages/say.ts), so they answer as he types and cost nothing.

/** [what to look for, what is said about it]; $ stands for the words found. */
export const WRITTEN: Array<[string, string]> = [
  [
    "\\b(?:additionally|furthermore|moreover|crucial(?:ly)?|pivotal|delves?|delving|tapestry|testament to|underscor(?:es?|ing)|multifaceted|landscape of|navigat(?:e|ing) the|plays? a (?:key|vital) role|robust|seamless(?:ly)?)\\b",
    "People write $ and hardly ever say it.",
  ],
  [
    "\\b(?:what|how|than|where) (?:he|she|they|it|we) (?:says?|said|claims?|wants?) (?:he|she|they|it|we)\\b[^.!?]{0,20}",
    "$ is hard to follow out loud. Say who and what again.",
  ],
  [
    "\\b(?:in conclusion|in summary|to sum up|at the end of the day|the bottom line is|when all is said and done|the takeaway|only time will tell|one thing is clear|moving forward)\\b",
    "$ is a wrap-up. Stop on the fact.",
  ],
  [
    "\\b(?:here'?s the (?:thing|kicker|catch|problem)|let that sink in|make no mistake|you won'?t believe|wait for it|buckle up|the real question is|and that'?s the point|that'?s the thing|think about that|spoiler alert)\\b",
    "$ is a hook. Go straight to what you mean.",
  ],
  [
    "\\b(?:experts|observers|critics|analysts|many people|some people|sources|studies) (?:say|said|argue|agree|believe|warn|claim|suggest|show)\\b",
    "$ doesn't tell anyone who. Name them.",
  ],
  [
    "\\b(?:it'?s|this is|that'?s|this isn'?t|it isn'?t|that isn'?t) (?:not )?(?:just|only|about) [^.!?]{3,60}[,.;] ?(?:it'?s|this is|that'?s|but) ",
    "$ sets one thing up to knock it down. Just say the second half.",
  ],
  ["\\bnot (?:just|only|merely) [^.!?]{3,70}\\bbut\\b", "$ Just say the second half."],
  [
    ",\\s(?:highlighting|underscoring|reflecting|showcasing|emphasi[sz]ing|signal(?:l)?ing|illustrating) [^.!?]*",
    "$ explains what was already said. Cut it.",
  ],
  [
    "\\b(?:speaks volumes|raises (?:serious |important |more )?questions|sends a (?:clear |strong )?message|a wake-up call|double-edged sword|perfect storm|game.?changer)\\b",
    "$ is a stock phrase. Say what happened.",
  ],
];

/** Served inside /say.js, and run by the tests as it stands there. */
export const PLAIN_JS = `const WRITTEN=${JSON.stringify(WRITTEN)}.map(x=>[new RegExp(x[0],"i"),x[1]]);
const written=s=>{const out=[];s=s.replace(/[\\u2018\\u2019]/g,"'");for(const [re,why] of WRITTEN){const m=re.exec(s);if(m){const t=m[0].replace(/^[\\s,]+|[\\s,;.]+$/g,"");out.push(why.replace("$",()=>"\\u201c"+(t.length>48?t.slice(0,46).replace(/\\s+\\S*$/,"")+"\\u2026":t)+"\\u201d"+(/^\\$ [A-Z]/.test(why)?":":"")))}}
  const each=s.split(/[.!?]+(?=\\s|$)/).map(x=>x.trim()).filter(Boolean),n=each.map(x=>x.split(/\\s+/).length);
  if(Math.max(0,...n)>45)out.push("One sentence is "+Math.max(...n)+" words. Stop once in the middle.");
  let run=0,most=0;n.forEach(x=>{run=x<9?run+1:0;most=Math.max(most,run)});if(most>3)out.push(most+" short sentences in a row sounds like a list. Join some with so, because or but.");
  const num=/(?:^|\\s)\\$?(\\d[\\d,.]*\\d|\\d)%?(?=[.,;:!?]|\\s|$)/g;let f;while((f=num.exec(s))){if(/^(1[6-9]|20)\\d\\d$/.test(f[1])||/(section|bill|part|clause)\\s*$/i.test(s.slice(0,f.index+1)))continue;if(/^[.!?]|^,? (and|but|so)\\b|^$/.test(s.slice(num.lastIndex)))out.push("Say what "+f[1]+" is a count of.");break}
return out.slice(0,3)};
const SPLIT=/^(and|but|or|so|because|that|which|who|when|where|while|if|than|then|with|from|for|in|on|at|to|by|of|as|after|before|under|over|about|into|until)$/i;
const breaths=(s,most=7)=>{const out=[];for(const part of s.trim().split(/(?<=[.!?;:,\\u2026]["\\u201d']?)\\s+/)){let w=part.split(/\\s+/).filter(Boolean);
  while(w.length>most){const mid=Math.min(most,Math.ceil(w.length/Math.ceil(w.length/most)));let at=mid,best=99;for(let k=3;k<=Math.min(most,w.length-2);k++)if(SPLIT.test(w[k])&&Math.abs(k-mid)<best){best=Math.abs(k-mid);at=k}
    out.push({t:w.slice(0,at).join(" "),end:false});w=w.slice(at)}
  if(!w.length)continue;const t=w.join(" "),p=out[out.length-1];
  if(p&&!p.end&&p.t.split(" ").length+w.length<=most&&(w.length<3||p.t.split(" ").length<3)){p.t+=" "+t;p.end=/[.!?]["\\u201d']?$/.test(t)}else out.push({t,end:/[.!?]["\\u201d']?$/.test(t)})}
  return out};
`;
