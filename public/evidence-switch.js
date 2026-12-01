import {claims,labels,packetFor} from "./dataset.js";

const cases={
    mars:{claim:"C01",alternate:"Mars makes one rotation in roughly 31 hours. Its trip around the Sun takes approximately 687 Earth days."},
    europa:{claim:"C05",alternate:"Europa completes an orbit around Jupiter in about 3.5 Earth days. Its rotation brings different sides into view from Jupiter during each orbit."},
    webb:{claim:"C09",alternate:"The James Webb Space Telescope was launched on 25 December 2021. The rocket was an Ariane 6, and the launch took place in French Guiana."}
};
const modes=[
    {id:"original",label:"Original"},
    {id:"withheld",label:"Remove key passage"},
    {id:"simulated",label:"Simulate a conflict"}
];
export function scenario(key,mode){
    const example=cases[key];
    const claim=claims.find(item=>item.id===example.claim);
    const source=packetFor(claim.packet).sources;
    const relevant=source.find(p=>p.id===claim.evidence);
    if(mode==="withheld")return {claim,passages:source.filter(p=>p.id!==relevant.id),verdict:"insufficient",note:`Removing ${relevant.id} removes the information required to decide. The remaining passage does not settle the claim.`,missing:relevant.id};
    if(mode==="simulated")return {claim,passages:source.map(p=>p.id===relevant.id?{...p,id:p.id+"′",text:example.alternate,url:null,simulated:true}:p),verdict:"contradicted",note:`The simulated version of ${relevant.id}′ directly conflicts with the fixed claim.`};
    return {claim,passages:source,verdict:"supported",note:claim.note};
}
export function mountSwitch(){
    const byId=id=>document.getElementById(id);
    const el=(tag,text,className)=>{
        const node=document.createElement(tag);
        if(text!==undefined)node.textContent=text;
        if(className)node.className=className;
        return node;
    };
    let mode="original";
    const buttons=modes.map(item=>{
        const button=el("button",item.label,"secondary");
        button.type="button";
        button.addEventListener("click",()=>{mode=item.id;render();});
        return button;
    });
    byId("switchModes").replaceChildren(...buttons);
    function render(){
        const result=scenario(byId("switchClaim").value,mode);
        buttons.forEach((button,i)=>button.setAttribute("aria-pressed",String(mode===modes[i].id)));
        byId("fixedClaim").textContent=result.claim.text;
        const verdict=byId("switchVerdict");
        verdict.dataset.outcome=result.verdict;
        verdict.replaceChildren(el("strong",labels[result.verdict]),el("p",result.note));
        const passages=result.passages.map(source=>{
            const card=el("section",undefined,"passage switch-passage"+(source.simulated?" simulated":""));
            const head=el("div",undefined,"passage-top");
            head.append(el("span",source.id,"passage-id"),el("h4",source.title));
            card.append(head,el("p",source.text));
            if(source.simulated)card.append(el("strong","SIMULATED TEXT","simulation-label"));
            else{
                const link=el("a","Open NASA source","source-link");
                link.href=source.url;link.target="_blank";link.rel="noopener noreferrer";card.append(link);
            }
            return card;
        });
        if(result.missing)passages.unshift(el("p",result.missing+" withheld","withheld"));
        byId("switchPassages").replaceChildren(...passages);
    }
    byId("switchClaim").addEventListener("change",render);
    render();
}
