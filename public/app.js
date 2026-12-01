import {packets,claims,labels,verdicts,packetFor,fixture,assess,score,parse,prompt} from "./dataset.js";

import {mountSwitch} from "./evidence-switch.js";

const $=id=>document.getElementById(id);
const answers={};
let index=0;
let run={name:"Illustrative example · hand-authored responses",answers:fixture,example:true};
let mode="review";
let filter=null;
const tabs=[...document.querySelectorAll("[data-view]")];

function el(tag,text,style){
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(style)node.className=style;
    return node;
}
function button(text,style,onClick){
    const node=el("button",text,style);
    node.type="button";
    node.addEventListener("click",onClick);
    return node;
}
function sourceLink(source){
    const a=el("a","Open NASA source","source-link");
    a.href=source.url;
    a.target="_blank";
    a.rel="noopener noreferrer";
    return a;
}
function view(next){
    mode=next;
    tabs.forEach(tab=>{
        const active=tab.dataset.view===next;
        tab.setAttribute("aria-pressed",String(active));
        $(tab.dataset.view).hidden=!active;
    });
    if(next==="score")drawScores();
    progress();
}
function progress(){
    const n=Object.keys(answers).length;
    $("progress").textContent=mode==="review"?`${n} / ${claims.length} reviewed`:mode==="switch"?"3 evidence scenarios":`${claims.length} scored items`;
}
function drawQueue(){
    $("queue").replaceChildren(...packets.map(packet=>{
        const group=el("div",undefined,"packet-group");
        group.append(el("p",packet.name));
        const line=el("div",undefined,"queue-line");
        claims.forEach((claim,i)=>{
            if(claim.packet!==packet.key)return;
            const choice=button(claim.id,"queue-button",()=>openClaim(i,true));
            const answer=answers[claim.id];
            if(answer)choice.classList.add(assess(claim,answer).grounded?"done":"revisit");
            if(i===index)choice.setAttribute("aria-current","step");
            choice.setAttribute("aria-label",claim.id+(answer?(assess(claim,answer).grounded?", correct":", reviewed"):", unreviewed"));
            line.append(choice);
        });
        group.append(line);
        return group;
    }));
    $("reset").disabled=!Object.keys(answers).length;
}
function syncEvidence(){
    const verdict=$("judge").elements.verdict.value;
    const evidence=$("evidence");
    evidence.disabled=verdict==="insufficient";
    evidence.required=verdict!=="insufficient";
    if(evidence.disabled)evidence.value="";
    document.querySelectorAll(".passage").forEach(node=>node.classList.toggle("selected",node.dataset.id===evidence.value));
    document.querySelectorAll(".passage-pick").forEach(node=>{node.disabled=evidence.disabled;});
}
function showFeedback(claim,answer){
    const output=$("feedback");
    output.replaceChildren();
    if(!answer)return;
    const result=assess(claim,answer);
    const reason=result.grounded?"Verdict and evidence match.":result.verdict?"Correct verdict. Check the passage.":"Revisit this verdict.";
    output.append(el("strong",reason),el("p",labels[claim.verdict]+(claim.evidence?" · "+claim.evidence:" · no passage"),"expected"),el("p",claim.note));
}
function openClaim(i,focus=false){
    index=i;
    const claim=claims[i];
    const packet=packetFor(claim.packet);
    const answer=answers[claim.id];
    $("claimLabel").textContent=claim.id+" · "+packet.name.toUpperCase();
    $("claimText").textContent=claim.text;
    $("packetTitle").textContent=packet.name;
    $("packetLabel").textContent=packet.label;
    $("evidence").replaceChildren(new Option("Choose a passage",""),...packet.sources.map(s=>new Option(s.id+" · "+s.title,s.id)));
    $("passages").replaceChildren(...packet.sources.map(source=>{
        const card=el("section",undefined,"passage");
        card.dataset.id=source.id;
        const header=el("div",undefined,"passage-top");
        header.append(el("span",source.id,"passage-id"),el("h3",source.title));
        const cite=button("Use "+source.id,"text passage-pick",()=>{
            $("evidence").value=source.id;
            syncEvidence();
        });
        const actions=el("div",undefined,"passage-actions");
        actions.append(cite,sourceLink(source));
        card.append(header,el("p",source.text),actions);
        return card;
    }));
    $("judge").reset();
    if(answer){
        $("judge").elements.verdict.value=answer.verdict;
        $("evidence").value=answer.evidence??"";
    }
    syncEvidence();
    showFeedback(claim,answer);
    drawQueue();
    progress();
    $("next").disabled=i===claims.length-1;
    if(focus)$("claimText").focus({preventScroll:true});
}
verdicts.forEach((verdict,i)=>{
    const label=el("label",undefined,"verdict "+verdict);
    const input=el("input");
    input.type="radio";input.name="verdict";input.value=verdict;input.required=true;
    input.addEventListener("change",syncEvidence);
    label.append(input,el("span",["✓","×","?"][i]+" "+labels[verdict]));
    $("labels").append(label);
});
$("evidence").addEventListener("change",syncEvidence);
$("judge").addEventListener("submit",event=>{
    event.preventDefault();
    const claim=claims[index];
    const verdict=event.target.elements.verdict.value;
    const answer={verdict,evidence:verdict==="insufficient"?null:$("evidence").value};
    answers[claim.id]=answer;
    showFeedback(claim,answer);
    drawQueue();
    progress();
});
$("next").addEventListener("click",()=>openClaim(index+1,true));
$("reset").addEventListener("click",()=>{
    if(!confirm("Clear all your verdicts for this session?"))return;
    Object.keys(answers).forEach(id=>delete answers[id]);
    openClaim(0,true);
});
tabs.forEach(tab=>tab.addEventListener("click",()=>view(tab.dataset.view)));

const axis=[...verdicts,"missing"];
const short={supported:"Supported",contradicted:"Contradicted",insufficient:"Insufficient",missing:"Missing"};
const matches=(row,expected,submitted)=>row.claim.verdict===expected&&(row.answer?.verdict??"missing")===submitted;
function drawDiagnostics(result){
    const table=$("matrix");
    const header=el("thead");
    const title=el("tr");
    title.append(el("th","Expected ↓ / Submitted →"),...axis.map(key=>el("th",short[key])));
    header.append(title);
    const body=el("tbody");
    verdicts.forEach(expected=>{
        const row=el("tr");
        const heading=el("th",short[expected]);
        heading.scope="row";
        row.append(heading);
        axis.forEach(submitted=>{
            const count=result.rows.filter(item=>matches(item,expected,submitted)).length;
            const cell=el("td");
            const active=filter?.expected===expected&&filter.submitted===submitted;
            const control=button(String(count),"matrix-cell"+(count?(expected===submitted?" success":" warning"):""),()=>{
                filter=active?null:{expected,submitted};
                drawScores();
                table.querySelector(`[data-cell="${expected}-${submitted}"]`)?.focus({preventScroll:true});
            });
            control.setAttribute("aria-label",`Expected ${short[expected]}, submitted ${short[submitted]}: ${count}`);
            control.setAttribute("aria-pressed",String(active));
            control.dataset.cell=expected+"-"+submitted;
            control.disabled=!count;
            cell.append(control);
            row.append(cell);
        });
        body.append(row);
    });
    table.replaceChildren(header,body);
    const wrongEvidence=result.verdicts-result.grounded;
    const unknowns=result.rows.filter(r=>r.claim.verdict==="insufficient"&&r.answer?.verdict==="supported").length;
    const disagrees=result.rows.filter(r=>r.claim.verdict==="contradicted"&&r.answer?.verdict==="supported").length;
    const values=[
        [unknowns,"Missing evidence treated as support"],
        [disagrees,"Direct contradictions treated as support"],
        [wrongEvidence,"Correct verdict, wrong citation"]
    ];
    $("patterns").replaceChildren(...values.map(([n,label])=>{
        const row=el("p",undefined,"pattern-line");
        row.append(el("strong",String(n)),el("span",label));
        return row;
    }));
}
$("clearFilter").addEventListener("click",()=>{filter=null;drawScores();$("matrix").querySelector("button:not(:disabled)")?.focus({preventScroll:true});});

function drawScores(){
    const result=score(run.answers);
    $("runLabel").textContent=`${run.name} · ${result.answered}/${claims.length} answered`;
    $("verdictScore").textContent=`${result.verdicts}/${claims.length}`;
    $("groundedScore").textContent=`${result.grounded}/${claims.length}`;
    const notSupported=claims.filter(claim=>claim.verdict!=="supported").length;
    $("acceptScore").textContent=`${result.unsupportedAccepted}/${notSupported}`;
    drawDiagnostics(result);
    const shown=filter?result.rows.filter(row=>matches(row,filter.expected,filter.submitted)):result.rows;
    $("rowFilter").textContent=filter?`${shown.length} matching · Expected ${short[filter.expected]} / Submitted ${short[filter.submitted]}`:`Showing all ${shown.length} claims`;
    $("clearFilter").hidden=!filter;
    $("results").replaceChildren(...shown.map(row=>{
        const {claim,answer}=row;
        const tr=el("tr");
        const th=el("th");
        th.scope="row";
        const audit=el("details");
        const explanation=el("div",undefined,"audit");
        explanation.append(el("p",claim.text),el("p",claim.note));
        if(claim.evidence){
            const source=packetFor(claim.packet).sources.find(source=>source.id===claim.evidence);
            explanation.append(el("p",source.id+" · "+source.text),sourceLink(source));
        }
        audit.append(el("summary",claim.id+" · "+packetFor(claim.packet).name),explanation);
        th.append(audit);
        const returned=el("td",answer?labels[answer.verdict]:"Missing");
        const expected=el("td",labels[claim.verdict]);
        const check=el("td",`${answer?.evidence??"—"} / ${claim.evidence??"—"}`);
        check.append(el("span",row.grounded?"Grounded":row.verdict?"Citation mismatch":answer?"Verdict mismatch":"No response","check "+(row.grounded?"pass":"miss")));
        tr.append(th,returned,expected,check);
        return tr;
    }));
}
$("showPrompt").addEventListener("click",()=>{
    $("promptText").value=prompt();
    $("copyStatus").textContent="";
    $("promptDialog").showModal();
});
$("copyPrompt").addEventListener("click",async()=>{
    try{
        await navigator.clipboard.writeText($("promptText").value);
        $("copyStatus").textContent="Copied.";
    }catch{
        $("promptText").select();
        $("copyStatus").textContent="Prompt selected. Copy it with your keyboard.";
    }
});
$("showImport").addEventListener("click",()=>{
    $("formError").textContent="";
    $("importDialog").showModal();
});
$("importForm").addEventListener("submit",event=>{
    event.preventDefault();
    try{
        const modelAnswers=parse($("modelJSON").value);
        run={name:$("modelName").value.trim()||"Model run",answers:modelAnswers,example:false};
        filter=null;
        $("importDialog").close();
        drawScores();
    }catch(error){$("formError").textContent=error.message;}
});
$("useFixture").addEventListener("click",()=>{
    run={name:"Illustrative example · hand-authored responses",answers:fixture,example:true};
    filter=null;
    drawScores();
});
$("export").addEventListener("click",()=>{
    const payload={suite:"Fact Trace v1",run:run.name,illustrative:run.example,...score(run.answers)};
    const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)+"\n"],{type:"application/json"}));
    const anchor=el("a");
    anchor.href=url;
    anchor.download="fact-trace-results.json";
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
});
document.querySelectorAll("[data-close]").forEach(control=>control.addEventListener("click",()=>$(control.dataset.close).close()));
openClaim(0);
mountSwitch();
