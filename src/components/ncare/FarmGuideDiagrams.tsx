import type { Language } from '../../types';
import type { GuideDiagramKey } from '../../data/farmGuideData';

interface DiagramProps {
  language: Language;
  diagramKey: GuideDiagramKey;
  spaceStats?: {
    birds: number;
    lengthFt: number;
    widthFt: number;
    heightFt: number;
    areaSqFt: number;
  };
}

export function FarmGuideDiagram({ language, diagramKey, spaceStats }: DiagramProps) {
  const te = language === 'te';

  if (diagramKey === 'farm-map' || diagramKey === 'site-map') {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#0B4D2E]/15 bg-[#FFFDF0] p-2">
        <svg viewBox="0 0 360 220" className="w-full h-auto" role="img" aria-label={te ? 'ఫారం పటం' : 'Farm Map'}>
          <rect x="8" y="8" width="344" height="204" rx="14" fill="#F0FDF4" stroke="#0B4D2E" strokeWidth="3" strokeDasharray="8 4" />
          {/* Fence label */}
          <rect x="130" y="1" width="100" height="16" rx="6" fill="#0B4D2E" />
          <text x="180" y="13" textAnchor="middle" fill="#FFFDF0" fontSize="9.5" fontWeight="700">
            {te ? 'కంచె' : 'Fence'}
          </text>

          {/* Main Shed */}
          <rect x="26" y="42" width="188" height="92" rx="10" fill="#FFFFFF" stroke="#0B4D2E" strokeWidth="2.5" />
          <rect x="26" y="42" width="188" height="22" rx="8" fill="#0B4D2E" />
          <text x="120" y="57" textAnchor="middle" fill="#FFFDF0" fontSize="11" fontWeight="700">
            {te ? 'ప్రధాన షెడ్' : 'Main Shed'}
          </text>
          <text x="120" y="96" textAnchor="middle" fill="#0B4D2E" fontSize="10" fontWeight="700">
            {te ? 'తూర్పు → పడమర' : 'East → West'}
          </text>
          <text x="120" y="114" textAnchor="middle" fill="#F97316" fontSize="9.5" fontWeight="700">
            {te ? 'గాలి వచ్చే జాలి' : 'Airflow Mesh'}
          </text>

          {/* Brooding Room */}
          <rect x="230" y="42" width="104" height="58" rx="10" fill="#FFF7ED" stroke="#F97316" strokeWidth="2.2" />
          <circle cx="282" cy="75" r="14" fill="#F97316" fillOpacity="0.2" stroke="#F97316" strokeWidth="1.5" />
          <text x="282" y="58" textAnchor="middle" fill="#C2410C" fontSize="10" fontWeight="700">
            {te ? 'పిల్లల గది' : 'Brooding Room'}
          </text>
          <text x="282" y="79" textAnchor="middle" fill="#C2410C" fontSize="8.5" fontWeight="700">
            {te ? 'వేడి బల్బు' : 'Heat Bulb'}
          </text>

          {/* Feed Room */}
          <rect x="230" y="116" width="104" height="58" rx="10" fill="#FFFFFF" stroke="#0B4D2E" strokeWidth="2" />
          <text x="282" y="142" textAnchor="middle" fill="#0B4D2E" fontSize="10" fontWeight="700">
            {te ? 'దాణా గది' : 'Feed Room'}
          </text>
          <text x="282" y="158" textAnchor="middle" fill="#4B5C50" fontSize="8.5" fontWeight="700">
            {te ? 'పొడి స్థలం' : 'Dry Store'}
          </text>

          {/* Water Tank */}
          <circle cx="62" cy="172" r="24" fill="#E0F2FE" stroke="#0B4D2E" strokeWidth="2" />
          <text x="62" y="170" textAnchor="middle" fill="#0B4D2E" fontSize="8.8" fontWeight="700">
            {te ? 'నీటి' : 'Water'}
          </text>
          <text x="62" y="182" textAnchor="middle" fill="#0B4D2E" fontSize="8.8" fontWeight="700">
            {te ? 'ట్యాంక్' : 'Tank'}
          </text>

          {/* Pipe line */}
          <path d="M86 172 L120 172 L120 134" fill="none" stroke="#0B4D2E" strokeWidth="2" strokeDasharray="4 3" />

          {/* Gate */}
          <rect x="148" y="198" width="64" height="16" rx="4" fill="#F97316" />
          <text x="180" y="210" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="700">
            {te ? 'గేటు' : 'Gate'}
          </text>

          {/* Trees / shade */}
          <circle cx="31" cy="148" r="7" fill="#0B4D2E" fillOpacity="0.2" />
          <circle cx="195" cy="168" r="9" fill="#0B4D2E" fillOpacity="0.2" />
          <text x="195" y="186" textAnchor="middle" fill="#0B4D2E" fontSize="8" fontWeight="700">
            {te ? 'నీడ చెట్టు' : 'Shade'}
          </text>
        </svg>
      </div>
    );
  }

  if (diagramKey === 'shed-cross' || diagramKey === 'low-cost-shed') {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#0B4D2E]/15 bg-[#FFFDF0] p-2">
        <svg viewBox="0 0 360 200" className="w-full h-auto" role="img" aria-label={te ? 'షెడ్ పటం' : 'Shed Design'}>
          {/* Ground */}
          <rect x="12" y="166" width="336" height="16" rx="4" fill="#0B4D2E" fillOpacity="0.16" />
          <text x="180" y="178" textAnchor="middle" fill="#0B4D2E" fontSize="9.5" fontWeight="700">
            {te ? 'నేల + పొట్టు (2–3 అంగుళాలు)' : 'Floor + Husk (2–3 in)'}
          </text>

          {/* Roof */}
          <polygon points="180,26 42,88 318,88" fill="#F97316" fillOpacity="0.22" stroke="#F97316" strokeWidth="3" />
          <text x="180" y="64" textAnchor="middle" fill="#C2410C" fontSize="10.5" fontWeight="700">
            {diagramKey === 'low-cost-shed'
              ? te
                ? 'వెదురు / రేకు పైకప్పు'
                : 'Bamboo / Tin Roof'
              : te
                ? 'పైకప్పు (బయట 2–3 అడుగులు)'
                : 'Roof Overhang (2–3 ft)'}
          </text>

          {/* Side posts & Wire Mesh */}
          <rect x="74" y="88" width="212" height="52" fill="#FFFFFF" stroke="#0B4D2E" strokeWidth="2" />
          <path d="M100 88v52M126 88v52M152 88v52M178 88v52M204 88v52M230 88v52M256 88v52" stroke="#0B4D2E" strokeOpacity="0.2" strokeWidth="1.2" />
          <path d="M74 105h212M74 122h212" stroke="#0B4D2E" strokeOpacity="0.2" strokeWidth="1.2" />

          {/* Lower Brick Wall */}
          <rect x="74" y="140" width="212" height="26" fill="#0B4D2E" />
          <text x="180" y="157" textAnchor="middle" fill="#FFFDF0" fontSize="9.5" fontWeight="700">
            {te ? 'కింది గోడ (2 అడుగులు)' : 'Lower Wall (2 ft)'}
          </text>

          {/* Airflow arrows */}
          <path d="M22 114 H66" stroke="#0B4D2E" strokeWidth="2.5" markerEnd="url(#arrow)" />
          <path d="M294 114 H338" stroke="#0B4D2E" strokeWidth="2.5" />
          <text x="44" y="106" textAnchor="middle" fill="#0B4D2E" fontSize="9" fontWeight="700">
            {te ? 'గాలి' : 'Air'}
          </text>
          <text x="316" y="106" textAnchor="middle" fill="#0B4D2E" fontSize="9" fontWeight="700">
            {te ? 'గాలి' : 'Air'}
          </text>

          {/* Height indicator */}
          <line x1="180" y1="26" x2="180" y2="166" stroke="#0B4D2E" strokeWidth="1.2" strokeDasharray="3 3" />
          <rect x="148" y="100" width="64" height="20" rx="6" fill="#FFFDF0" stroke="#0B4D2E" strokeWidth="1" />
          <text x="180" y="114" textAnchor="middle" fill="#0B4D2E" fontSize="9" fontWeight="700">
            {te ? '10–12 అ.' : '10–12 ft'}
          </text>

          <text x="180" y="195" textAnchor="middle" fill="#4B5C50" fontSize="9.5" fontWeight="700">
            {te ? 'వైర్ మెష్ గాలి ప్రవాహం పటం' : 'Wire Mesh Cross-Airflow Diagram'}
          </text>
        </svg>
      </div>
    );
  }

  if (diagramKey === 'space-calc') {
    const l = spaceStats?.lengthFt ?? 25;
    const w = spaceStats?.widthFt ?? 10;
    const h = spaceStats?.heightFt ?? 10;
    const a = spaceStats?.areaSqFt ?? 250;
    return (
      <div className="overflow-hidden rounded-2xl border border-[#0B4D2E]/15 bg-[#FFFDF0] p-2">
        <svg viewBox="0 0 360 165" className="w-full h-auto" role="img" aria-label={te ? 'స్థలం లెక్క పటం' : 'Space Diagram'}>
          <rect x="52" y="34" width="256" height="92" rx="10" fill="#FFFFFF" stroke="#0B4D2E" strokeWidth="3" />
          <rect x="52" y="34" width="256" height="92" rx="10" fill="#0B4D2E" fillOpacity="0.06" />
          <text x="180" y="24" textAnchor="middle" fill="#0B4D2E" fontSize="11.5" fontWeight="700">
            {te ? `పొడవు: ${l} అడుగులు` : `Length: ${l} ft`}
          </text>
          <text x="26" y="84" textAnchor="middle" fill="#C2410C" fontSize="10.5" fontWeight="700" transform="rotate(-90 26 84)">
            {te ? `వెడల్పు: ${w} అ.` : `Width: ${w} ft`}
          </text>
          <text x="180" y="76" textAnchor="middle" fill="#0B4D2E" fontSize="14" fontWeight="800">
            {te ? `${a} చ.అ.` : `${a} sq.ft`}
          </text>
          <text x="180" y="98" textAnchor="middle" fill="#F97316" fontSize="11" fontWeight="700">
            {te ? `ఎత్తు: ${h} అడుగులు` : `Height: ${h} ft`}
          </text>
          <text x="180" y="148" textAnchor="middle" fill="#4B5C50" fontSize="10" fontWeight="700">
            {te ? `ఒక కోడికి దాదాపు 2.5 చ.అ.` : `Approx. 2.5 sq.ft per adult bird`}
          </text>
        </svg>
      </div>
    );
  }

  if (diagramKey === 'brooding-room') {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#0B4D2E]/15 bg-[#FFFDF0] p-2">
        <svg viewBox="0 0 360 185" className="w-full h-auto" role="img" aria-label={te ? 'పిల్లల గది పటం' : 'Brooding Room'}>
          <circle cx="180" cy="96" r="76" fill="#FFFFFF" stroke="#0B4D2E" strokeWidth="3" />
          <circle cx="180" cy="96" r="24" fill="#F97316" fillOpacity="0.25" stroke="#F97316" strokeWidth="2" />
          <text x="180" y="94" textAnchor="middle" fill="#C2410C" fontSize="9.5" fontWeight="700">
            {te ? 'వేడి' : 'Heat'}
          </text>
          <text x="180" y="106" textAnchor="middle" fill="#C2410C" fontSize="9.5" fontWeight="700">
            {te ? 'బల్బు' : 'Bulb'}
          </text>

          <circle cx="130" cy="64" r="14" fill="#ECFDF3" stroke="#0B4D2E" strokeWidth="1.8" />
          <text x="130" y="67" textAnchor="middle" fill="#0B4D2E" fontSize="8" fontWeight="700">{te ? 'దాణా' : 'Feed'}</text>

          <circle cx="230" cy="64" r="14" fill="#E0F2FE" stroke="#0B4D2E" strokeWidth="1.8" />
          <text x="230" y="67" textAnchor="middle" fill="#0B4D2E" fontSize="8" fontWeight="700">{te ? 'నీరు' : 'Water'}</text>

          <circle cx="130" cy="128" r="14" fill="#E0F2FE" stroke="#0B4D2E" strokeWidth="1.8" />
          <text x="130" y="131" textAnchor="middle" fill="#0B4D2E" fontSize="8" fontWeight="700">{te ? 'నీరు' : 'Water'}</text>

          <circle cx="230" cy="128" r="14" fill="#ECFDF3" stroke="#0B4D2E" strokeWidth="1.8" />
          <text x="230" y="131" textAnchor="middle" fill="#0B4D2E" fontSize="8" fontWeight="700">{te ? 'దాణా' : 'Feed'}</text>

          <text x="180" y="182" textAnchor="middle" fill="#0B4D2E" fontSize="10" fontWeight="700">
            {te ? 'గుండ్రని రక్షణ వలయం (మూలలు ఉండకూడదు)' : 'Round Chick Guard (No sharp corners)'}
          </text>
        </svg>
      </div>
    );
  }

  if (diagramKey === 'nest-box') {
    return (
      <div className="overflow-hidden rounded-2xl border border-[#0B4D2E]/15 bg-[#FFFDF0] p-2">
        <svg viewBox="0 0 360 175" className="w-full h-auto" role="img" aria-label={te ? 'గుడ్లు పెట్టే గూడు' : 'Laying Nest Box'}>
          <rect x="65" y="28" width="110" height="104" rx="10" fill="#FFFFFF" stroke="#0B4D2E" strokeWidth="2.5" />
          <rect x="185" y="28" width="110" height="104" rx="10" fill="#FFFFFF" stroke="#0B4D2E" strokeWidth="2.5" />
          <rect x="75" y="102" width="90" height="22" rx="6" fill="#F97316" fillOpacity="0.25" />
          <rect x="195" y="102" width="90" height="22" rx="6" fill="#F97316" fillOpacity="0.25" />
          <ellipse cx="108" cy="108" rx="9" ry="7" fill="#FFFDF0" stroke="#F97316" strokeWidth="1.5" />
          <ellipse cx="132" cy="108" rx="9" ry="7" fill="#FFFDF0" stroke="#F97316" strokeWidth="1.5" />
          <ellipse cx="235" cy="108" rx="9" ry="7" fill="#FFFDF0" stroke="#F97316" strokeWidth="1.5" />
          <text x="120" y="62" textAnchor="middle" fill="#0B4D2E" fontSize="11" fontWeight="700">
            {te ? '12 × 12 అంగు.' : '12 × 12 in'}
          </text>
          <text x="240" y="62" textAnchor="middle" fill="#0B4D2E" fontSize="11" fontWeight="700">
            {te ? '4–5 కోళ్లకు 1' : '1 per 4–5 hens'}
          </text>
          <text x="180" y="156" textAnchor="middle" fill="#0B4D2E" fontSize="10" fontWeight="700">
            {te ? 'నేల నుంచి 1.5 అడుగుల ఎత్తులో పొడి పొట్టుతో' : 'Mount 1.5 ft high with dry paddy husk'}
          </text>
        </svg>
      </div>
    );
  }

  // floor-litter / fence-safety / feeders-drinkers clean visual summary
  return (
    <div className="overflow-hidden rounded-2xl border border-[#0B4D2E]/15 bg-[#FFFDF0] p-2">
      <svg viewBox="0 0 360 140" className="w-full h-auto" role="img" aria-label={te ? 'ఫారం పటం' : 'Farm Diagram'}>
        {diagramKey === 'floor-litter' && (
          <>
            <rect x="30" y="80" width="300" height="32" rx="6" fill="#0B4D2E" />
            <text x="180" y="100" textAnchor="middle" fill="#FFFDF0" fontSize="11" fontWeight="700">
              {te ? 'సిమెంట్ లేదా గట్టి మట్టి నేల' : 'Cement or Compact Mud Floor'}
            </text>
            <rect x="30" y="42" width="300" height="36" rx="6" fill="#F97316" fillOpacity="0.28" stroke="#F97316" strokeWidth="2" />
            <text x="180" y="64" textAnchor="middle" fill="#C2410C" fontSize="11" fontWeight="700">
              {te ? 'పొడి వరి పొట్టు (2–3 అంగుళాలు)' : 'Dry Paddy Husk (2–3 inches)'}
            </text>
          </>
        )}
        {diagramKey === 'fence-safety' && (
          <>
            <rect x="30" y="88" width="300" height="32" rx="4" fill="#0B4D2E" fillOpacity="0.16" />
            <rect x="46" y="24" width="268" height="64" fill="#FFFFFF" stroke="#0B4D2E" strokeWidth="2.5" strokeDasharray="6 3" />
            <rect x="46" y="88" width="268" height="18" fill="#F97316" fillOpacity="0.3" stroke="#F97316" strokeWidth="1.8" />
            <text x="180" y="60" textAnchor="middle" fill="#0B4D2E" fontSize="11.5" fontWeight="700">
              {te ? '6 అడుగుల జాలి కంచె + పై వల' : '6 ft Wire Fence + Top Net'}
            </text>
            <text x="180" y="101" textAnchor="middle" fill="#C2410C" fontSize="9.5" fontWeight="700">
              {te ? 'భూమిలో 1 అడుగు లోతు' : 'Buried 1 ft underground'}
            </text>
          </>
        )}
        {diagramKey === 'feeders-drinkers' && (
          <>
            <rect x="36" y="34" width="132" height="72" rx="12" fill="#FFF7ED" stroke="#F97316" strokeWidth="2.2" />
            <text x="102" y="64" textAnchor="middle" fill="#C2410C" fontSize="11.5" fontWeight="700">
              {te ? 'దాణా గిన్నెలు' : 'Feeders'}
            </text>
            <text x="102" y="84" textAnchor="middle" fill="#0B4D2E" fontSize="10" fontWeight="700">
              {te ? '100 కోళ్లకు 4 పెద్దవి' : '4 large / 100 birds'}
            </text>

            <rect x="192" y="34" width="132" height="72" rx="12" fill="#ECFDF3" stroke="#0B4D2E" strokeWidth="2.2" />
            <text x="258" y="64" textAnchor="middle" fill="#0B4D2E" fontSize="11.5" fontWeight="700">
              {te ? 'నీటి గిన్నెలు' : 'Drinkers'}
            </text>
            <text x="258" y="84" textAnchor="middle" fill="#0B4D2E" fontSize="10" fontWeight="700">
              {te ? '100 కోళ్లకు 4 పెద్దవి' : '4 large / 100 birds'}
            </text>
          </>
        )}
      </svg>
    </div>
  );
}
