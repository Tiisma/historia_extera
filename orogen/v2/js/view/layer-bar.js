/* Source and licences: https://github.com/Tiisma/historia_extera/tree/main/viewer/public/orogen */
import{DEPOSITS as e,METALS as t}from"../geology/deposits.js";import{AGES as n}from"../geology/ages.js";import{CLIMATE_LAYERS as r,SEASONAL_LAYERS as i,FINISHED_ONLY_LAYERS as a}from"../evolution/climate-view.js";import{GEOLOGY_LAYERS as o}from"../evolution/geology-view.js";import{FARMING_LAYERS as s}from"../evolution/farming-view.js";export const CLIMATE_SUB=new Set([...r].filter(e=>!a.has(e)));const c=e=>String(e).replace(/&/g,`&amp;`).replace(/"/g,`&quot;`).replace(/</g,`&lt;`),l=(e,t,n=!1)=>`<option value="${e}"${n?` selected`:``}>${c(t)}</option>`,u=[[`Atmosphere`,[[`pressure`,`Pressure`]]],[`Ocean`,[[`upwelling`,`Upwelling`],[`ice`,`Ice`]]],[`Land`,[[`tempRange`,`Temperature range`],[`rainShadow`,`Rain shadow`],[`aridity`,`Aridity`],[`growing`,`Growing season`],[`rainSeason`,`Rain seasonality`]]]],d=[[`metal`,`from the history`],[`mineral`,`climate and rivers`],[`fuel`,`fuel`],[`stone`,`stone`],[`gem`,`gems`],[`building`,`building stone`]];function f(){let n=e=>t.filter(t=>t.group===e).map(e=>l(`m.${e.id}`,e.name)).join(``);return l(`all`,`All metals and minerals`,!0)+`<optgroup label="Metals and minerals">${n(`metal`)}</optgroup><optgroup label="Fuel">${n(`fuel`)}</optgroup>`+d.map(([t,n])=>`<optgroup label="By kind of deposit: ${n}">${e.filter(e=>e.group===t).map(e=>l(e.id,e.name)).join(``)}</optgroup>`).join(``)}export function mountLayerBar({comes:e=`Comes with Add detail`,platesTip:t=``,without:r=[]}={}){let i=e=>document.getElementById(e);i(`layerBar`).innerHTML=`
        <div id="viewStrip" class="view-strip" role="toolbar" aria-label="View">
            <div class="vs-seg" role="group" aria-label="Globe or map"><button type="button" data-mode="globe">Globe</button><button type="button" data-mode="map">Flat map</button></div>
            <select id="viewMode" hidden aria-hidden="true" tabindex="-1">
                <option value="globe">Globe</option>
                <option value="map">Flat map</option>
            </select>
            <span class="vs-item" id="mapProjectionGroup" data-view="map" title="The map's shape: equirectangular (the plain 2 : 1 map), Mercator, Robinson, Equal Earth, Mollweide, Hammer, Winkel Tripel, the globe as two hemispheres, an azimuthal (polar) map, or Van der Grinten's world in a circle. Each has its own options; the export offers the same"><label for="mapProjection">Projection</label> <select id="mapProjection"></select><span id="mapProjOpts" class="xp-proj-opts" hidden></span></span>
            <label class="vs-item" id="mapCenterLonGroup" data-view="map">Centre <input type="range" id="sMapCenterLon" min="-180" max="180" value="0" step="5" aria-label="Centre longitude"><span class="v" id="vMapCenterLon">0&deg;</span></label>
            <label class="toggle-label"><input type="checkbox" id="chkGrid" checked><span class="toggle-track"><span class="toggle-thumb"></span></span>Grid lines</label>
            <span class="vs-item" id="gridSpacingGroup"><select id="gridSpacing" aria-label="Grid spacing">
                <option value="30">30&deg;</option>
                <option value="15" selected>15&deg;</option>
                <option value="10">10&deg;</option>
                <option value="5">5&deg;</option>
                <option value="2.5">2.5&deg;</option>
            </select></span>
            <span class="vs-item" id="paletteGroup" title="How heights are coloured on the Terrain view"><label for="palette">Colours</label> <select id="palette">
            <optgroup label="Maps">
            <option value="relief" selected>Relief</option>
            <option value="topographic">Topographic</option>
            <option value="natural">Natural</option>
            <option value="swiss">Swiss</option>
            <option value="school">School atlas</option>
            <option value="etopo">ETOPO</option>
            <option value="dem">DEM</option>
            <option value="scientific">Scientific</option>
            <option value="satellite">Blue Marble (by height)</option>
            <option value="grey">Grey</option>
            <option value="antique">Antique</option>
            </optgroup>
            <optgroup label="Other worlds">
            <option value="arid">Arid</option>
            <option value="frozen">Frozen</option>
            <option value="lush">Lush</option>
            <option value="alien">Alien</option>
            <option value="volcanic">Volcanic</option>
            </optgroup>
            </select></span>
            <label class="toggle-label" title="Shade the planet by its relief, lit from the north-west. Off, every view is flat colour, the mountains shown by their colours alone and no sun glinting on the sea (a texture to light in a 3D program; the export has its own Hillshade switch)"><input type="checkbox" id="chkShade" checked><span class="toggle-track"><span class="toggle-thumb"></span></span>Hillshade</label>
            <label class="toggle-label" title="Clouds over the planet, from its climate — more where it rains, fewer under the dry highs — drifting slowly with the winds. On the Satellite view; the export has a Clouds layer and Satellite with clouds"><input type="checkbox" id="chkClouds" checked><span class="toggle-track"><span class="toggle-thumb"></span></span>Clouds</label>
            <span class="vs-item" id="waterGroup">
                <label class="toggle-label"><input type="checkbox" id="chkWater" checked><span class="toggle-track"><span class="toggle-thumb"></span></span>Rivers &amp; lakes</label>
                <label class="toggle-label" id="regimeRow" title="Colour the rivers by their year — each month's rain and snowmelt, run down the rivers: blue, permanent; violet, permanent with a yearly flood season (the Nile's, from rains far upstream; a snowmelt flood); cyan, seasonal — dry some months; brown, dry most of the year. Hover a river for its flood months"><input type="checkbox" id="chkRegime"><span class="toggle-track"><span class="toggle-thumb"></span></span>By regime</label>
                <span class="vs-item" id="riverDensityGroup" title="Which rivers are drawn, by how much water they carry: Few — 150 m³/s and more; Normal — 40 m³/s; Many — 8 m³/s. The bigger a river, the stronger its line; seasonal rivers are dashed, and those dry most of the year dotted"><select id="riverDensity">
                <option value="150">Few</option>
                <option value="40" selected>Normal</option>
                <option value="8">Many</option>
                </select></span>
            </span>
        </div>
        <div class="layer-row">
            <button type="button" id="viewFold" class="vs-fold" aria-controls="viewStrip" aria-expanded="false" aria-label="View options" title="View options: globe or map, projection, grid lines, colours, hillshade, rivers"><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M3.5 1.5 7 5 3.5 8.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <div class="map-tabs" id="mapTabs">
                <button class="map-tab active" data-layer="terrain">Terrain</button>
                <button class="map-tab" data-layer="satellite" title="The planet as from space: each climate's colours climbing with the land to rock and snow, rivers and fresh lakes greening dry country, snow and ice from its climate, its clouds from its climate too (the Clouds toggle hides them), for the year, January or July. ${c(e)}">Satellite</button>
                <button class="map-tab" data-layer="climate" title="The moment's climate: Köppen zones, temperature, rain, winds and currents — and under More, pressure, upwelling, ice, aridity and more">Climate</button>
                <button class="map-tab" data-layer="geology" title="What the history left in the rock: its rocks, its ore, fuel and mineral deposits and what each technological age could reach. ${c(e)}">Geology</button>
                <button class="map-tab" data-layer="farming" title="What the land could feed, and how its people would live: farmland — soil × ground × growing season, by rain alone or with water brought by flood farming and canals, terraces and raised fields — each place's staple food, whether its people would farm, herd or gather, and how many it could feed. ${c(e)}. In beta">Food</button>
                <button class="map-tab" data-layer="heightmap">Heightmap</button>
                <button class="map-tab" data-layer="plates"${t?` title="${c(t)}"`:``}>Plates</button>
            </div>
        </div>
        <div id="subBar" class="layer-subbar" hidden>
            <div class="map-tabs" id="climateTabs">
                <button class="map-tab" data-layer="koppen">Köppen</button>
                <button class="map-tab" data-layer="temperature">Temperature</button>
                <button class="map-tab" data-layer="rain">Rain</button>
                <button class="map-tab" data-layer="wind">Wind</button>
                <button class="map-tab" data-layer="currents">Currents</button>
            </div>
            <select id="climateMore" aria-label="More climate layers" title="More climate layers: pressure, the sea, and what the land's twelve months say">
                <option value="">More…</option>
                ${u.map(([e,t])=>`<optgroup label="${e}">${t.map(([e,t])=>l(e,t)).join(``)}</optgroup>`).join(``)}
            </select>
            <div class="map-tabs" id="geologyTabs" hidden>
                <button class="map-tab" data-layer="geoRocks" title="What the land is made of at the surface: sediment and sedimentary rock, volcanic rock, granite, metamorphic rock and the ancient shields — from the history's rock record">Rocks</button>
                <button class="map-tab" data-layer="geoDeposits" title="Where the ores, fuels and minerals lie — each system from the history's arcs, belts, basins, plumes and cratons, and from the climate and the rivers: poor, moderate or rich">Deposits</button>
                <button class="map-tab" data-layer="geoAges" title="What a people of each technological age could reach — Stone, Copper, Bronze, Iron, Industrial — and fuel, gems and building stone: each one's resources, poor to rich, and where bronze or iron could be made">Ages</button>
            </div>
            <select id="depositPick" aria-label="Which deposits" title="Which deposits: all the metals and minerals together (each place its richest), one metal or fuel alone — or a kind of deposit, by how it formed" hidden>${f()}</select>
            <select id="agePick" aria-label="Age" title="The technological age: what its people could reach — deeper and poorer ore as technology grows" hidden>${n.map(e=>l(e.id,e.name,e.id===`bronze`)).join(``)}</select>
            <select id="ageRes" aria-label="Which resource" title="All of the age's resources (each place its richest), one alone, or where its metal could be made" hidden></select>
            <div class="map-tabs" id="farmingTabs" hidden>
                <button class="map-tab" data-layer="farmLand" title="What the land could grow: green by rain alone, teal where only water brought makes it farmable. The legend's chips switch the farming techniques on and off">Farmland</button>
                <button class="map-tab" data-layer="farmStaple" title="What each place would live on most — paddy grains, cool-season grains, warm-season grains, roots and tubers, livestock, fish or wild foods — paler where it feeds less well, striped where a second does nearly as well. The legend's chips show one alone">Staple food</button>
                <button class="map-tab" data-layer="farmLife" title="How each place's people would live — farming, herding or gathering (hunting, fishing and gathering: gatherers keep to their way unless farming or herding would feed ten times as many) — striped where a second does nearly as well. The legend's chips show how many each could feed, alone">Lifestyle</button>
                <button class="map-tab" data-layer="farmPeople" title="How many people the land could feed, pre-industrial, with the farming techniques chosen, each place by its way of life — a tenth to a few a km² where gatherers live, a few on herders' pasture and in the rainforests (their poor ground farmed in long fallows), over a hundred a km² on the richest river plains">People</button>
                <button class="map-tab" data-layer="farmSoil" title="How fertile the ground is: river silt and loess richest, then volcanic ash; black earth under grassland, leached red earth in the wet tropics, acid podzol under boreal forest">Soil</button>
                <button class="map-tab" data-layer="farmSeason" title="The months crops grow: warm enough and wet enough — by rain alone, or watered">Growing season</button>
                <span class="evo-beta">Beta</span>
            </div>
            <select id="season" aria-label="Season">
                <option value="year" selected>Year</option>
                <option value="jan">January</option>
                <option value="jul">July</option>
            </select>
        </div>
        <div id="climateChip" class="evo-chip" hidden><span id="climateChipText"></span><button id="climateChipBtn">Calculate</button></div>`,i(`mobileViewSwitch`).innerHTML=`
        <option value="terrain">Terrain</option>
        <option value="satellite">Satellite</option>
        <option value="heightmap">Heightmap</option>
        <option value="plates">Plates</option>
        <optgroup label="Climate">${[[`koppen`,`Köppen`],[`temperature`,`Temperature`],[`rain`,`Rain`],[`wind`,`Wind`],[`currents`,`Currents`]].map(([e,t])=>l(e,t)).join(``)}</optgroup>
        <optgroup id="mobileGeology" label="Geology">${[[`geoRocks`,`Rocks`],[`geoDeposits`,`Deposits`],[`geoAges`,`Ages`]].map(([e,t])=>l(e,t)).join(``)}</optgroup>
        <optgroup id="mobileFarming" label="Food">${[[`farmLand`,`Farmland`],[`farmStaple`,`Staple food`],[`farmLife`,`Lifestyle`],[`farmPeople`,`People`],[`farmSoil`,`Soil`],[`farmSeason`,`Growing season`]].map(([e,t])=>l(e,t)).join(``)}</optgroup>
        <optgroup label="Climate: more">${u.flatMap(([,e])=>e).map(([e,t])=>l(e,t)).join(``)}</optgroup>`,i(`legendCard`).innerHTML=`<div id="climateLegend" class="viz-legend"></div><div id="regimeLegend" class="evo-koppen evo-regime-legend" hidden></div>`;for(let e of document.querySelectorAll(`#layerBar .map-tab`))e.type=`button`,e.setAttribute(`aria-pressed`,String(e.classList.contains(`active`)));for(let e of r)document.querySelector(`#mapTabs [data-layer="${e}"]`)?.remove(),i(`mobileViewSwitch`).querySelector(`option[value="${e}"]`)?.remove(),e===`geology`&&i(`mobileGeology`)?.remove(),e===`farming`&&i(`mobileFarming`)?.remove()}export class LayerBar{constructor(e,{onLayer:t=()=>{},onPick:n=()=>{}}={}){let r=this.$=e=>document.getElementById(e);this.view=e,this.onLayer=t,this.onPick=n,this.last={climate:`koppen`,geology:`geoRocks`,farming:`farmLand`};for(let e of document.querySelectorAll(`#mapTabs .map-tab, #climateTabs .map-tab, #geologyTabs .map-tab, #farmingTabs .map-tab`))e.addEventListener(`click`,()=>this.setLayer(e.dataset.layer));r(`mobileViewSwitch`).addEventListener(`change`,e=>this.setLayer(e.target.value)),r(`climateMore`).addEventListener(`change`,e=>{e.target.value&&this.setLayer(e.target.value)}),r(`season`).addEventListener(`change`,t=>{e.season=t.target.value,n()}),r(`depositPick`).addEventListener(`change`,t=>{e.deposit=t.target.value,n()}),r(`agePick`).addEventListener(`change`,t=>{e.age=t.target.value,e.ageRes=`all`,this.fillAgeRes(),n()}),r(`ageRes`).addEventListener(`change`,t=>{e.ageRes=t.target.value,n()});let i=t=>{e.layer===`geoAges`&&(e.ageRes=e.ageRes===t.dataset.ageRes?`all`:t.dataset.ageRes,r(`ageRes`).value=e.ageRes,n())};r(`climateLegend`).addEventListener(`click`,e=>{let t=e.target.closest(`[data-age-res]`);t&&i(t)}),r(`climateLegend`).addEventListener(`keydown`,e=>{let t=e.target.closest(`[data-age-res]`);t&&(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),i(t))}),this.fillAgeRes()}fillAgeRes(){let e=n.find(e=>e.id===this.view.age),t=this.$(`ageRes`);t.innerHTML=`<option value="all">All its resources</option>`+e.resources.map(e=>`<option value="${e.id}">${e.name}</option>`).join(``)+(e.potential?`<option value="potential">${e.potential.name} potential</option>`:``),t.value=this.view.ageRes}setLayer(e){let t=this.$,n=this.last;e===`climate`&&(e=n.climate),e===`geology`&&(e=n.geology),e===`farming`&&(e=n.farming),CLIMATE_SUB.has(e)&&(n.climate=e);let r=o.has(e),a=s.has(e);r&&(n.geology=e),a&&(n.farming=e),this.view.layer=e;let c=(e,t)=>{e.classList.toggle(`active`,t),e.setAttribute(`aria-pressed`,String(t))};for(let t of document.querySelectorAll(`#mapTabs .map-tab`))c(t,t.dataset.layer===e||t.dataset.layer===`climate`&&CLIMATE_SUB.has(e)||t.dataset.layer===`geology`&&r||t.dataset.layer===`farming`&&a);for(let t of document.querySelectorAll(`#climateTabs .map-tab, #geologyTabs .map-tab, #farmingTabs .map-tab`))c(t,t.dataset.layer===e);let l=t(`climateMore`),u=!!l.querySelector(`option[value="${e}"]`);l.value=u?e:``,l.classList.toggle(`active`,u),t(`mobileViewSwitch`).value=e,t(`subBar`).hidden=!CLIMATE_SUB.has(e)&&!i.has(e)&&!r&&!a,t(`climateTabs`).hidden=t(`climateMore`).hidden=!CLIMATE_SUB.has(e),t(`geologyTabs`).hidden=!r,t(`farmingTabs`).hidden=!a,t(`season`).hidden=!i.has(e),t(`depositPick`).hidden=e!==`geoDeposits`,t(`agePick`).hidden=t(`ageRes`).hidden=e!==`geoAges`,this.onLayer(e)}}