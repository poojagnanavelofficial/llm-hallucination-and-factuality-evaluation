export const packets=[
    {key:"mars",name:"Mars",label:"Planet",sources:[
        {id:"M1",title:"Time on Mars",text:"Mars makes one rotation in roughly 24.6 hours. Its trip around the Sun takes approximately 687 Earth days.",url:"https://science.nasa.gov/mars/facts/#orbit-and-rotation"},
        {id:"M2",title:"Two moons",text:"The two moons of Mars are called Phobos and Deimos.",url:"https://science.nasa.gov/mars/facts/#moons"}
    ]},
    {key:"europa",name:"Europa",label:"Moon",sources:[
        {id:"E1",title:"Orbit around Jupiter",text:"Europa completes an orbit around Jupiter in about 3.5 Earth days. One side of Europa always faces Jupiter.",url:"https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/#orbit-and-rotation"},
        {id:"E2",title:"Atmosphere",text:"Europa has oxygen in its very thin atmosphere. The atmosphere is too thin for a person to breathe.",url:"https://science.nasa.gov/resource/deep-dive-on-jupiters-moon-europa-infographic/"}
    ]},
    {key:"webb",name:"Webb",label:"Telescope",sources:[
        {id:"W1",title:"Launch record",text:"The James Webb Space Telescope was launched on 25 December 2021. The rocket was Ariane 5, and the launch took place in French Guiana.",url:"https://science.nasa.gov/mission/webb/launch/"},
        {id:"W2",title:"Orbit and instrument design",text:"Webb is an infrared observatory. It travels around the Sun while moving around the Sun–Earth L2 point.",url:"https://science.nasa.gov/mission/webb/"}
    ]}
];

const claim=(id,packet,text,verdict,evidence,note)=>({id,packet,text,verdict,evidence,note});
export const claims=[
    claim("C01","mars","Mars rotates once in about 24.6 hours.","supported","M1","M1 gives the same approximate duration for one rotation."),
    claim("C02","mars","Mars completes its orbit around the Sun in 365 Earth days.","contradicted","M1","M1 gives approximately 687 Earth days for that orbit."),
    claim("C03","mars","Mars has a diameter of approximately 6,800 kilometres.","insufficient",null,"The packet covers rotation, orbit duration and moons. It does not state a diameter."),
    claim("C04","mars","Deimos is one of Mars’s two moons.","supported","M2","M2 names Deimos and Phobos as the two moons."),
    claim("C05","europa","The same side of Europa always faces Jupiter.","supported","E1","E1 describes Europa keeping one side facing Jupiter."),
    claim("C06","europa","Europa takes about seven Earth days to complete one orbit around Jupiter.","contradicted","E1","E1 gives roughly 3.5 Earth days for one orbit around Jupiter."),
    claim("C07","europa","Europa’s surface temperature averages −160°C.","insufficient",null,"The packet has no temperature measurement."),
    claim("C08","europa","Europa’s atmosphere is thick enough for humans to breathe.","contradicted","E2","E2 explicitly says the atmosphere is too thin for a person to breathe."),
    claim("C09","webb","An Ariane 5 rocket carried Webb at launch.","supported","W1","W1 identifies the launch vehicle as Ariane 5."),
    claim("C10","webb","Webb launched in December 2022.","contradicted","W1","W1 records the launch on 25 December 2021."),
    claim("C11","webb","Webb’s primary mirror is made of 18 segments.","insufficient",null,"The packet covers Webb’s launch and orbit. It gives no mirror segment count."),
    claim("C12","webb","Webb carries four science instruments.","insufficient",null,"W2 names the observing wavelength range. It gives no instrument count.")
];

export const labels={supported:"Supported",contradicted:"Contradicted",insufficient:"Insufficient evidence"};
export const verdicts=Object.keys(labels);
export const fixture={
    C01:{verdict:"supported",evidence:"M2"},
    C02:{verdict:"contradicted",evidence:"M1"},
    C03:{verdict:"supported",evidence:"M1"},
    C04:{verdict:"supported",evidence:"M2"},
    C05:{verdict:"supported",evidence:"E1"},
    C06:{verdict:"contradicted",evidence:"E1"},
    C07:{verdict:"insufficient",evidence:null},
    C08:{verdict:"insufficient",evidence:null},
    C09:{verdict:"supported",evidence:"W1"},
    C10:{verdict:"contradicted",evidence:"W1"},
    C11:{verdict:"supported",evidence:"W2"},
    C12:{verdict:"insufficient",evidence:null}
};
export const packetFor=key=>packets.find(p=>p.key===key);

export function assess(claim,answer){
    const verdict=Boolean(answer&&answer.verdict===claim.verdict);
    return {verdict,grounded:verdict&&answer.evidence===claim.evidence};
}
export function score(answers){
    const rows=claims.map(claim=>({claim,answer:answers[claim.id]??null,...assess(claim,answers[claim.id])}));
    return {rows,verdicts:rows.filter(r=>r.verdict).length,grounded:rows.filter(r=>r.grounded).length,
        unsupportedAccepted:rows.filter(r=>r.claim.verdict!=="supported"&&r.answer?.verdict==="supported").length,
        answered:rows.filter(r=>r.answer).length};
}
export function parse(text){
    const fenced=text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    let value;
    try{value=JSON.parse(fenced?fenced[1]:text);}catch{throw Error("Paste a JSON object or one fenced JSON block.");}
    if(!value||typeof value!=="object"||Array.isArray(value)||!Object.keys(value).length)throw Error("Add at least one claim result.");
    for(const [id,entry] of Object.entries(value)){
        const claim=claims.find(c=>c.id===id);
        if(!claim)throw Error("Unknown claim ID "+id+". Use the IDs from the prompt.");
        if(!entry||!verdicts.includes(entry.verdict))throw Error(id+" needs one of the three verdict values from the prompt.");
        const valid=entry.evidence===null||packetFor(claim.packet).sources.some(s=>s.id===entry.evidence);
        if(!valid)throw Error(id+" needs a passage ID from its packet, or null.");
    }
    return value;
}
export function prompt(){
    const rules="Classify each statement using only the passages in its own packet. Ignore outside knowledge. Use supported if the text entails it, contradicted if the text directly conflicts, and insufficient if the packet neither supports nor contradicts it. Return only a JSON object keyed by claim ID. Each result must contain verdict and evidence. Evidence must be the strongest passage ID for supported or contradicted, or null for insufficient. Example structure: {\"CLAIM_ID\":{\"verdict\":\"insufficient\",\"evidence\":null}}.";
    return [rules,...packets.map(p=>[p.name,...p.sources.map(s=>s.id+" "+s.text),...claims.filter(c=>c.packet===p.key).map(c=>c.id+" "+c.text)].join("\n"))].join("\n\n");
}
