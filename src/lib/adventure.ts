export const worlds = [
    { name: 'Letná lúka', guide: 'Bobor mostár', animal: '🦫', theme: 'meadow' },
    { name: 'Jesenný les', guide: 'Sova strážkyňa', animal: '🦉', theme: 'autumn' },
    { name: 'Zimné hory', guide: 'Tučniak prievozník', animal: '🐧', theme: 'snow' },
    { name: 'Jarná záhrada', guide: 'Žabka pri potoku', animal: '🐸', theme: 'spring' },
    { name: 'Púštne mesto', guide: 'Ťava karavanárka', animal: '🐪', theme: 'desert' },
    { name: 'Ľadové kráľovstvo', guide: 'Ľadový čarodej', animal: '🧙', theme: 'ice' },
    { name: 'Kozmická stanica', guide: 'Robot navigátor', animal: '🤖', theme: 'space' },
] as const;

// Give each gate two or three questions, keeping every selected exercise exactly once.
export function adventureStages(count: number) {
    const worldCount = Math.min(worlds.length, Math.ceil(count / 5));
    const stages = [];
    let offset = 0;
    for (let world = 0; world < worldCount; world++) {
        const size = Math.ceil((count - offset) / (worldCount - world));
        const gates = Math.ceil(size / 3);
        for (let gate = 0; gate < gates; gate++) {
            const amount = Math.floor(size * (gate + 1) / gates) - Math.floor(size * gate / gates);
            stages.push({ world, gate, gates, offset, amount });
            offset += amount;
        }
    }
    return stages;
}

export type Stage = ReturnType<typeof adventureStages>[number];

type Section = 'stump' | 'stairs' | 'river' | 'islands' | 'warp' | 'spring' | 'canopy' | 'dash';
type Course = [string, ...Section[]];
const courses: Course[][] = [
    [
        ['Pri potoku', 'stump', 'river', 'canopy'],
        ['Čarovné hríby', 'warp', 'spring', 'dash', 'stairs'],
        ['Bobrie ostrovy', 'islands', 'stump', 'spring', 'river'],
    ],
    [
        ['V korunách', 'stairs', 'canopy', 'river', 'spring'],
        ['Lesná skratka', 'dash', 'warp', 'islands', 'canopy'],
        ['Medzi pňami', 'stump', 'stairs', 'warp', 'stairs', 'dash'],
    ],
    [
        ['Ľadové kryhy', 'river', 'islands', 'stairs', 'spring'],
        ['Horský priesmyk', 'stairs', 'spring', 'stairs', 'warp', 'canopy'],
        ['Pod ľadovcom', 'canopy', 'dash', 'islands', 'river', 'stump'],
    ],
    [
        ['Žabie skoky', 'spring', 'islands', 'spring', 'river', 'canopy'],
        ['Kvetinový chodník', 'warp', 'canopy', 'stairs', 'dash', 'islands'],
        ['Za vodopádom', 'islands', 'dash', 'river', 'warp', 'spring'],
    ],
    [
        ['Púštne schody', 'stairs', 'dash', 'stairs', 'warp', 'stump'],
        ['Oáza', 'dash', 'spring', 'islands', 'canopy', 'river'],
        ['Tajná brána', 'warp', 'stump', 'spring', 'warp', 'stairs', 'dash'],
    ],
    [
        ['Ľadový labyrint', 'islands', 'canopy', 'warp', 'river', 'spring'],
        ['Cez zamrznuté jazerá', 'spring', 'stairs', 'islands', 'spring', 'islands'],
        ['Severná žiara', 'canopy', 'warp', 'dash', 'stairs', 'river', 'canopy'],
    ],
    [
        ['Skok na obežnú dráhu', 'spring', 'warp', 'canopy', 'spring', 'stairs', 'dash'],
        ['Hviezdna cesta', 'canopy', 'islands', 'warp', 'stairs', 'spring', 'river'],
        ['Návrat domov', 'dash', 'warp', 'spring', 'stairs', 'islands', 'canopy', 'spring'],
    ],
];

type Gap = { start:number; end:number; kind:'water' | 'warp'; spring:boolean };

export function trail(stage: Stage, seed = 0) {
    const [name, ...sections] = courses[stage.world][stage.gate % 3];
    if (stage.world === 0 && stage.gate === 0) {
        if (seed === 1) sections[1] = 'islands';
        if (seed === 2) sections.splice(2, 1, 'stairs', 'spring');
    } else if (stage.world === 0 && stage.gate === 1) {
        if (seed === 1) sections.splice(0, 2, 'spring', 'warp');
        if (seed === 2) sections.splice(2, 2, 'canopy', 'river');
    } else if (seed) {
        const other = 1 + seed % (sections.length-1);
        [sections[1], sections[other]] = [sections[other], sections[1]];
    }
    const speed = 164 + Math.min(42, (stage.world + stage.gate)*8);
    const logs: {x:number; height:number}[] = [];
    const ledges: {x:number; height:number; width:number}[] = [];
    const stars: {x:number; y:number}[] = [];
    const gaps: Gap[] = [];
    const rests: number[] = [];
    const star = (x:number, y:number) => stars.push({x,y});
    const platform = (x:number, height:number, width:number) => {
        ledges.push({x,height,width});
        star(x,height+40);
    };
    // Vary the run-ups without changing jump distances or the route on a retry.
    let x = 294;
    sections.forEach((section,i) => {
        const variant = (seed + i*7 + stage.world) % 3;
        rests.push(x-148);
        if (section === 'river' || section === 'warp' || section === 'islands' || section === 'spring') {
            const spring = section === 'spring';
            const count = section === 'islands' ? 2 + stage.world%2 : 1;
            for (let j=0; j<count; j++) {
                const width = Math.round(speed * (spring ? .91 : .43 + ((variant+j)%3)*.035));
                gaps.push({start:x, end:x+width, kind:section === 'warp' ? 'warp' : 'water', spring});
                star(x-81,spring ? 90 : 40);
                star(x+width*.11,spring ? 217 : 135);
                star(x+width*.84,spring ? 212 : 164);
                x += width + (j+1<count ? 158 : 0);
            }
        } else if (section === 'stairs') {
            for (let j=0; j<3; j++) {
                logs.push({x, height:55+j*48});
                star(x-42,108+j*48);
                star(x+15,165+j*42);
                if (j<2) x += 86;
            }
            platform(x+149,98,124);
            x += 245;
        } else if (section === 'dash') {
            for (let j=0; j<9; j++) star(x+j*60,40+Math.round(115*Math.sin(Math.PI*(j%4)/4)));
            x += 480;
        } else {
            const height = 45+variant*14;
            logs.push({x,height});
            star(x-85,40);
            star(x-35,105);
            star(x+15,155);
            platform(x+100,94+variant*12,114);
            x += 100;
            if (section === 'canopy') {
                platform(x+150,175,105);
                platform(x+300,105,130);
                x += 300;
            }
            x += 80;
        }
        x += 330+variant*45;
    });
    const finish = x;
    rests.push(finish-134);
    const tokens = Array.from({length:stage.amount}, (_,i) =>
        rests[Math.round(i*sections.length/Math.max(1,stage.amount-1))]);
    return { name, finish, logs, ledges, stars, gaps, tokens, speed };
}
export type Trail = ReturnType<typeof trail>;
export function newRunner() {
    return {
        x:65, y:0, vy:0, direction:1 as 1 | -1, jumps:0, blocked:false, collected:0,
        stars:new Set<number>(), retries:new Set<number>(), fall:null as Gap | null, delay:0,
    };
}
export type Runner = ReturnType<typeof newRunner>;

export function leap(runner: Runner) {
    if (runner.fall || runner.jumps >= 2 || runner.y >= 224) return;
    runner.vy = runner.jumps ? 475 : 620;
    runner.jumps++;
    runner.blocked = false;
}

export function approach(r: Runner, path: Trail) {
    const gaps = r.direction === 1 ? path.gaps : [...path.gaps].reverse();
    return gaps.find(g => {
        const distance = r.direction === 1 ? g.start-r.x : r.x-g.end;
        return distance >= 0 && distance < 235;
    });
}

function recover(r: Runner) {
    const gap = r.fall!;
    r.retries.add(gap.start);
    r.x = gap.kind === 'warp' ? 65 : gap.start-80;
    r.y = r.vy = r.jumps = 0;
    r.direction = 1;
    r.fall = null;
    r.delay = 0;
}

// Physics is in world units, independent of screen size and frame rate.
export function advance(r: Runner, path: Trail, seconds: number) {
    let remaining = Math.min(seconds, .08);
    while (remaining > 1e-9) {
        const dt = Math.min(remaining, 1 / 120);
        remaining -= dt;
        if (r.fall) {
            r.delay -= dt;
            if (r.delay <= 0) recover(r);
            continue;
        }
        const oldY = r.y;
        const ahead = approach(r,path);
        const speed = ahead && !r.y && !r.vy && !ahead.spring ? path.speed*.72 : path.speed;
        let x = Math.max(36, Math.min(path.finish, r.x + r.direction * speed * dt));
        r.vy -= 1440 * dt;
        r.y += r.vy * dt;
        r.blocked = false;
        if (ahead && r.y <= 0) {
            const edge = r.direction === 1 ? ahead.start : ahead.end;
            if (ahead.spring && Math.abs(x-edge) <= 23) {
                r.vy = 820;
                r.y = 1;
                r.jumps = 1;
            } else if (!ahead.spring && r.retries.has(ahead.start) && (x-edge)*r.direction >= -18) {
                x = edge-18*r.direction;
                r.blocked = true;
            }
        }
        for (const log of path.logs) {
            if (Math.abs(x - log.x) >= 43) continue;
            if (oldY < log.height && r.y < log.height) {
                x = log.x - r.direction * 43;
                r.blocked = true;
            }
        }
        let floor = 0;
        for (const log of path.logs) {
            if (Math.abs(x-log.x) <= 43 && oldY >= log.height) floor = Math.max(floor,log.height);
        }
        for (const p of path.ledges) {
            if (Math.abs(x - p.x) <= p.width / 2 && oldY >= p.height) floor = Math.max(floor, p.height);
        }
        const gap = path.gaps.find(g => x > g.start && x < g.end);
        if (gap && r.y <= 0) {
            r.x = x;
            r.fall = gap;
            r.delay = .95;
            r.blocked = false;
            continue;
        }
        if (r.y <= floor) {
            r.y = floor;
            r.vy = 0;
            r.jumps = 0;
        }
        r.x = x;
        if (x === 36) r.direction = 1;
        if (x >= path.tokens[r.collected]) r.collected++;
        path.stars.forEach((star, i) => {
            if (Math.abs(x - star.x) < 33 && Math.abs(r.y + 35 - star.y) < 43) r.stars.add(i);
        });
    }
}
