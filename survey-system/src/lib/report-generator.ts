// =============================================================================
// Report Generator — Direct, explicit section builder
// No templates, no condition engine, no field aliasing.
// Each section is built with clear field mappings.
// LLM used only for executive_summary.
// =============================================================================

import type {
  ReportTemplate,
  ReportSection,
  SurveyReport,
  ContentSource,
  ReportSectionType,
} from '@/types/survey-report.types'
import type { Customer, Surveyor, CompanyProfile } from '@/types/database.types'
import { BUILDING_DEFECTS } from '@/types/survey-wizard.types'
import type {
  CondensationRoomData,
  TimberRoomData,
  WoodwormRoomData,
} from '@/types/survey-wizard.types'
import { loadWizardData } from './survey-wizard-data'
import { loadSurveyPhotos } from './survey-photo-service'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabase } from './supabase-client'
import { primarySurveyTypeFromTags } from './survey-tags'

// =============================================================================
// Template Loading (kept — used for template_id on report record)
// =============================================================================

export async function loadDefaultTemplate(
  surveyType: string,
  client: SupabaseClient<any, any, any> = getSupabase()
): Promise<ReportTemplate | null> {
  const supabase = client
  if (!supabase) {
    throw new Error('Supabase client not available')
  }

  const { data, error } = await supabase
    .from('report_templates')
    .select('*')
    .eq('survey_type', surveyType)
    .eq('is_default', true)
    .single()

  if (error) {
    console.error(`Error loading template for ${surveyType}:`, error)
    return null
  }

  return data as ReportTemplate
}

// =============================================================================
// Boilerplate Constants
// =============================================================================

// ABOUT_US_TEXT — now loaded from company_profile.about_us_text

function buildSurveyContextText(reportedDefect: string): string {
  // Only state the reported problem when one was actually recorded — a
  // circular filler sentence tells the customer nothing
  const reportedBlock = reportedDefect
    ? `In accordance with your instructions, we carried out a specific defects inspection of the above property for the following reported problem:

Reported defect: ${reportedDefect}`
    : `In accordance with your instructions, we carried out a specific defects inspection of the above property.`
  return `${reportedBlock}

Orientation

The terms left, right, front and rear are used as viewed from the outside of the building, facing the front elevation.

Scope of Inspection

This inspection was limited to identifying evidence of the problems listed above within the areas indicated to us at the time of our visit. Any areas not referred to in this report were not inspected and are not covered by our findings or estimate.

Where treatment has been recommended, this is on the understanding that the specified area has not previously been treated under an existing guarantee, unless otherwise stated.

Abbreviations

DPC — Damp Proof Course · DPM — Damp Proof Membrane · USCC — Under Separate Contract and Costs · ACMs — Asbestos Containing Materials · WME — Wood Moisture Equivalent (the standard moisture meter reading)`
}

const ANCILLARY_TEXT = `Our estimate does not include the removal or replacement of floor coverings, furnishings, furniture, stored items in roof voids, or any other items that may obstruct the works.

Please arrange for rooms to be cleared of anything delicate or of value before our arrival on site. We are happy to roll back and loosely relay carpets where possible.

Any time spent clearing areas to enable work to proceed will be charged at our standard day rates and added to your final account, unless otherwise agreed in writing.`

const EXTENT_TEXT = `We have reported on the areas inspected in accordance with your instructions. If you believe any areas have been omitted or that we have misinterpreted your requirements, please contact us immediately.

Our findings relate to conditions evident at the time of inspection. We are not commenting on the general risk of dampness, fungal decay or any other defect not visible during our visit, or that may develop in the future.`

// R17: Appended to extent_of_survey for damp surveys only.
const SOLID_FLOORS_DISCLAIMER =
  'Please note that solid floor areas have not been included within this survey. Should concerns arise regarding damp to solid floor areas, a separate assessment can be arranged upon request.'

const PAYMENT_TEXT = `An initial payment of 30% of the contract value is required before works commence. This covers the cost of ordering materials specific to your project and securing a date in our installation schedule.

The remaining balance is due upon satisfactory completion of all works.`

function buildGuaranteeParagraph(profile: CompanyProfile): string {
  return `We offer 25-year company guarantees on rising damp, dry rot, and woodworm treatments, with a 7-year warranty on mould treatment. All guarantees cover both materials and labour. Our membrane products carry a 25-year manufacturer's product guarantee. Insurance-backed guarantees are available through the Protected Guarantee scheme, which operates independently of the contractor and does not rely on renewal premiums for continued cover — providing genuine long-term protection that is fully transferable to future property owners.`
}

// =============================================================================
// Helper Functions
// =============================================================================

function getDefectLabel(defectKey: string): string {
  const defect = BUILDING_DEFECTS.find((d) => d.value === defectKey)
  return defect?.label || defectKey.replace(/_/g, ' ')
}

// Urgency tier classification for building defects.
// Matches the three workbook variants:
//   short_term  — safety-critical structural defects (within 3 months)
//   guarantee   — defects that may affect treatment guarantee if unaddressed
//   monitoring  — cosmetic/minor defects for routine maintenance
const DEFECT_TIERS = {
  short_term: new Set([
    'wall_cracks',   // Cracks/movement to walls — structural concern
    'lintel_cracks', // Cracks/movement to lintels — structural concern
  ]),
  guarantee: new Set([
    'chimney_pointing',
    'chimney_flashings',
    'ridge_tiles',
    'verge_pointing',
    'hip_pointing',
    'slipped_slates',
    'loose_slates',
    'missing_slates',
    'defective_gutters',
    'blocked_gutters',
    'external_pointing',
    'perished_brickwork',
    'defective_joint',
  ]),
  monitoring: new Set([
    'perished_paintwork',
    'wet_rot_joinery',
  ]),
}

function formatFloorLevel(floorLevel: string | undefined): string {
  if (!floorLevel) return 'Unknown Floor'

  const floorMap: Record<string, string> = {
    ground: 'Ground Floor',
    first: 'First Floor',
    second: 'Second Floor',
    third: 'Third Floor',
    basement: 'Basement',
    loft: 'Loft Space',
  }

  return floorMap[floorLevel.toLowerCase()] || floorLevel
}

function getTreatmentLabel(code: string | undefined): string {
  if (!code) return 'Treatment to be specified'
  const map: Record<string, string> = {
    membrane: 'Cavity drain membrane system',
    injection: 'Chemical DPC injection',
    tanking: 'Cementitious tanking system',
  }
  return map[code] || code.replace(/_/g, ' ')
}

function formatFlooringType(code: string | undefined): string {
  if (!code) return 'timber'
  const map: Record<string, string> = {
    weyrock_18mm: 'Weyrock 18mm',
    weyrock_22mm: 'Weyrock 22mm',
    std_tg_floorboards: 'standard tongue and groove',
    victorian_tg_floorboards: 'Victorian tongue and groove',
    engineered_flooring_sheet: 'engineered flooring sheet',
  }
  return map[code] || code.replace(/_/g, ' ')
}

// =============================================================================
// Condensation Causes Builder
// =============================================================================

interface CondensationFactor {
  icon_key: string
  title: string
  description: string
}

function isOlderProperty(approxBuildYear: string | undefined): boolean {
  if (!approxBuildYear) return false
  const year = approxBuildYear.toLowerCase()
  if (year.includes('pre') || year.includes('victorian') || year.includes('edwardian')) return true
  const matches = year.match(/\d{4}/)
  if (matches) {
    return parseInt(matches[0]) < 1980
  }
  return false
}

function buildCondensationCausesContent(
  condensationRooms: any[],
  sd: any,
  aw: any
): { content: string; data: Record<string, unknown> } {
  const factors: CondensationFactor[] = []

  // Factor 1: Inadequate Ventilation
  const roomsWithPoorVentilation = condensationRooms.filter(
    (r) => r.room_data?.condensation && !r.room_data.condensation.ventilation_adequate
  )
  const fanRooms = condensationRooms.filter((r) => r.room_data?.condensation?.fan_recommended)
  const pivNeeded =
    (aw?.piv_count || 0) > 0 ||
    condensationRooms.some((r) => r.room_data?.condensation?.piv_recommended)

  if (roomsWithPoorVentilation.length > 0 || fanRooms.length > 0 || pivNeeded) {
    let ventDesc =
      'Our inspection identified inadequate ventilation within the property. '
    if (roomsWithPoorVentilation.length > 0) {
      const roomNames = roomsWithPoorVentilation.map((r: any) => r.name).join(', ')
      ventDesc += `Ventilation was found to be insufficient in: ${roomNames}. `
    }
    ventDesc +=
      'Without adequate air circulation, moisture-laden air produced by everyday activities — such as cooking, bathing, and breathing — cannot be expelled from the property. This allows humidity levels to build, creating the conditions necessary for condensation to form on cold surfaces.'
    if (pivNeeded) {
      ventDesc +=
        ' A positive input ventilation (PIV) system has been recommended to address the overall ventilation deficit within the property.'
    }
    factors.push({ icon_key: 'ventilation', title: 'Inadequate Ventilation', description: ventDesc })
  }

  // Factor 2: High Moisture Production
  const highMoistureRooms = condensationRooms.filter((r) =>
    ['bathroom', 'kitchen', 'utility'].includes(r.room_type)
  )
  const windowCondRooms = condensationRooms.filter(
    (r) => r.room_data?.condensation?.condensation_on_windows
  )

  if (highMoistureRooms.length > 0 || windowCondRooms.length > 0) {
    let moistDesc = 'Elevated levels of moisture production were identified during the inspection. '
    if (highMoistureRooms.length > 0) {
      const roomNames = highMoistureRooms.map((r: any) => r.name).join(', ')
      moistDesc += `Activities within high-moisture areas (${roomNames}) generate significant quantities of water vapour through cooking, bathing, and the use of appliances. `
    }
    if (windowCondRooms.length > 0) {
      moistDesc +=
        'Condensation observed on windows confirms that internal humidity levels regularly exceed the dew point of internal surfaces. '
    }
    moistDesc +=
      'Without adequate ventilation to remove this excess moisture, it migrates into adjoining areas where it contacts cooler surfaces and condenses.'
    factors.push({ icon_key: 'moisture', title: 'High Moisture Production', description: moistDesc })
  }

  // Factor 3: Cold Surfaces / Thermal Bridging
  const isSolidConstruction = ['solid_brick', 'stone', 'concrete'].includes(
    sd?.construction_type || ''
  )
  const olderProperty = isOlderProperty(sd?.approx_build_year)

  if (isSolidConstruction || olderProperty) {
    let coldDesc = ''
    if (isSolidConstruction) {
      const constructLabel = (sd.construction_type as string).replace(/_/g, ' ')
      coldDesc += `This property is of ${constructLabel} construction, which typically has lower thermal resistance than modern cavity or insulated construction. `
    }
    if (olderProperty) {
      coldDesc += `Properties built to the standards of this period generally lack the thermal insulation levels required by current Building Regulations. `
    }
    coldDesc +=
      'As a result, wall and window surfaces can become significantly colder than the internal air temperature during autumn and winter months. When warm, humid internal air contacts these cold surfaces, the temperature drops below the dew point and condensation forms — most visibly on north-facing walls, external corners, and around window frames where thermal bridging is most pronounced.'
    factors.push({
      icon_key: 'insulation',
      title: 'Cold Surfaces and Thermal Bridging',
      description: coldDesc,
    })
  }

  // Factor 4: Black Mould — confirms sustained condensation conditions
  const mouldRooms = condensationRooms.filter(
    (r) => r.room_data?.condensation?.black_mould_present
  )
  if (mouldRooms.length > 0) {
    const severities: string[] = mouldRooms
      .map((r: any) => r.room_data?.condensation?.mould_severity)
      .filter(Boolean)
    const hasModerateOrSevere = severities.some((s) => s === 'moderate' || s === 'severe')
    const roomNames = mouldRooms.map((r: any) => r.name).join(', ')
    let mouldDesc = `Black mould growth was identified in ${roomNames}. The presence of mould confirms that condensation conditions have been present for a sustained period, as mould requires consistently elevated relative humidity levels to establish and spread. `
    if (hasModerateOrSevere) {
      mouldDesc +=
        'The extent of mould growth observed indicates that conditions have been conducive for some time. Treatment must include eradication of existing mould alongside addressing the underlying causes to prevent recurrence and safeguard the health of occupants.'
    } else {
      mouldDesc +=
        'Prompt treatment of both the mould and the underlying causes is recommended to prevent the problem from progressing.'
    }
    factors.push({ icon_key: 'mould', title: 'Black Mould Growth', description: mouldDesc })
  }

  // Fallback: insufficient data — provide general explanation
  if (factors.length === 0) {
    factors.push(
      {
        icon_key: 'ventilation',
        title: 'Inadequate Ventilation',
        description:
          'Insufficient ventilation prevents the escape of moisture-laden air produced by everyday activities such as cooking, bathing, and breathing. Without adequate air exchange, internal humidity levels rise until condensation forms on cold surfaces.',
      },
      {
        icon_key: 'heating',
        title: 'Insufficient Heating',
        description:
          'Inadequate or inconsistent heating allows internal surfaces to cool significantly below the temperature of the internal air. When warm, humid air contacts these cold surfaces, the temperature drops below the dew point and condensation forms.',
      },
      {
        icon_key: 'moisture',
        title: 'High Moisture Production',
        description:
          'Everyday domestic activities produce large quantities of water vapour. Cooking, bathing, and drying clothes indoors collectively add significant moisture to the internal environment. Without effective ventilation, this moisture accumulates and condensation follows.',
      },
      {
        icon_key: 'insulation',
        title: 'Poor Thermal Insulation',
        description:
          'Cold bridging through poorly insulated walls, floors, and window frames creates cold spots on internal surfaces. These cold spots act as collection points for condensation, particularly during colder months when the temperature differential between inside and outside is greatest.',
      }
    )
  }

  // Build plain text content for edit mode / PDF fallback
  const intro =
    'Condensation occurs when moisture-laden air comes into contact with cold surfaces, causing water vapour to condense. The following factors have been identified as contributing to the condensation problems observed at this property:'
  const factorText = factors
    .map((f) => `${f.title}\n\n${f.description}`)
    .join('\n\n')
  const closing =
    'The recommended works detailed in the Scope of Works section below are designed to address these underlying causes and provide long-term resolution of the condensation issues identified.'

  // R15: PIV benefits reference — shown when PIV has been recommended or specified.
  const pivNote = pivNeeded
    ? '\n\nFor more information about the benefits of Positive Input Ventilation, please visit our website or contact our office.'
    : ''

  const content = `${intro}\n\n${factorText}\n\n${closing}${pivNote}`

  return { content, data: { factors } }
}

// =============================================================================
// Treatment Methodology — Professional process sequences for damp & timber
// =============================================================================

interface TreatmentMethodology {
  id: string
  title: string
  intro: string
  steps: string[]
}

const METHODOLOGY_MEMBRANE: TreatmentMethodology = {
  id: 'cavity_drain_membrane',
  title: 'Cavity Drain Membrane System',
  intro:
    'Where cavity drain membrane has been specified, the following treatment sequence will be followed:',
  steps: [
    'Remove existing plaster to all affected wall surfaces',
    'Remove skirting boards from affected areas',
    'Prepare wall surfaces — remove all loose material and clean down to a sound substrate',
    'Install cavity drain membrane, installed to manufacturers recommended specifications',
    'Seal all joints and edges using approved jointing tape and sealant to manufacturers specifications',
    'Install plasterboard over the membrane, fixed back to the solid wall at regular centres',
    'Apply multi-finish skim coat plaster to achieve a smooth finished surface',
    'Remove and dispose of all arising waste materials via licensed carrier',
  ],
}

const METHODOLOGY_TANKING: TreatmentMethodology = {
  id: 'cementitious_tanking',
  title: 'Cementitious Tanking System',
  intro:
    'Where cementitious tanking has been specified, the following treatment sequence will be followed:',
  steps: [
    'Remove existing plaster finishes and contaminated render to all affected areas',
    'Hack back to a sound substrate, removing all loose and friable material',
    'Apply first coat of cementitious tanking slurry to the prepared surface',
    'Allow first coat to cure, then apply second coat at right angles to the first to ensure full coverage',
    'Form cove fillets at all wall/floor junctions to prevent bridging and maintain a continuous waterproof barrier',
    'Apply renovation plaster system over the tanked surface to achieve a finished level',
    'Remove and dispose of all arising waste materials via licensed carrier',
  ],
}

// Review pt 4 — Warmline DC must generate report wording like any other wall treatment.
// Draft wording pending Steven's sign-off; steps mirror the tone of the other methodologies.
const METHODOLOGY_WARMLINE: TreatmentMethodology = {
  id: 'warmline_iwi',
  title: 'Warmline Internal Wall Insulation (Warmline DC)',
  intro:
    'Where Warmline internal wall insulation has been specified, the following treatment sequence will be followed:',
  steps: [
    'Prepare wall surfaces — remove wall coverings and any loose or friable material to leave a clean, sound substrate',
    'Apply the manufacturer-approved adhesive to the prepared wall surface',
    'Bond the Warmline thermal insulation lining to the wall with close-butted joints, installed to the manufacturers recommended specification',
    'Fill and finish all joints to leave a continuous, even surface ready for the specified plaster finish or decoration',
    'Remove and dispose of all arising waste materials via licensed carrier',
  ],
}

const METHODOLOGY_DPC_INJECTION: TreatmentMethodology = {
  id: 'dpc_injection',
  title: 'Chemical Damp Proof Course Injection',
  intro:
    'Where chemical DPC injection has been specified, the following treatment sequence will be followed:',
  steps: [
    'Drill injection holes at prescribed centres (typically 100–115mm apart) along the mortar course at a minimum of 150mm above external ground level',
    'Inject BBA-approved chemical DPC cream into each hole under controlled pressure, ensuring full penetration of the masonry',
    'Reinstate all drill holes using a sand and cement mortar to a flush finish',
    'Allow to fully cure before application of associated plaster works above the injection line',
  ],
}

const METHODOLOGY_WET_ROT: TreatmentMethodology = {
  id: 'wet_rot_treatment',
  title: 'Schedule for Treatment of Wet Rot',
  intro:
    'Where wet rot (Coniophora puteana or similar species) has been identified, the following treatment sequence will be followed:',
  steps: [
    'Identify and mark all affected timber — treatment and cutting back will extend a minimum of 300mm beyond the last visible signs of decay',
    'Provide adequate support to the structure above the affected area as required during works',
    'Carefully remove and cut out all decayed timber to the prescribed margins beyond visible decay',
    'Grind back and clean mortar courses on all adjacent and exposed brickwork faces',
    'Wire scrub all exposed masonry faces to remove fungal material',
    'Apply fungicidal preservative treatment to all exposed timber surfaces and adjacent masonry',
    'Wrap the ends of all replacement timbers in DPC material where they are to be built into masonry',
    'Install pre-treated replacement structural timbers of the appropriate specification',
    'Reinstate flooring and finishes as applicable',
    'Remove all arising debris, bag and remove from site',
    'Clean down working area and dispose of all waste via licensed carrier',
  ],
}

const METHODOLOGY_DRY_ROT: TreatmentMethodology = {
  id: 'dry_rot_treatment',
  title: 'Schedule for Treatment of Dry Rot',
  intro:
    'Where dry rot (Serpula lacrymans) has been identified, the following treatment sequence will be followed. Note: dry rot mycelium is capable of spreading through masonry — cutting back will therefore extend a minimum of 1 metre beyond the last visible signs of growth:',
  steps: [
    'Identify and mark all affected timber and masonry — cutting back will extend a minimum of 1 metre beyond the last visible signs of Serpula lacrymans growth',
    'Provide adequate support to the structure above the affected area as required during works',
    'Carefully remove and cut out all decayed timber to the prescribed margins beyond visible decay',
    'Grind back and clean mortar courses on all adjacent and exposed brickwork faces',
    'Wire scrub all exposed masonry faces to remove fungal growth and mycelium',
    'Apply sterilant treatment (Wykabor 20 or equivalent biocide) to all affected masonry surfaces by brush application',
    'Install irrigation tubes into masonry for ongoing sterilant dosing where the extent of mycelium penetration warrants continued treatment',
    'Apply fungicidal preservative treatment to all exposed timber surfaces and adjacent masonry',
    'Wrap the ends of all replacement timbers in DPC material where they are to be built into masonry',
    'Install pre-treated replacement structural timbers of the appropriate specification',
    'Reinstate flooring and finishes as applicable',
    'Remove all arising debris, bag and remove from site',
    'Clean down working area and dispose of all waste via licensed carrier',
  ],
}

const METHODOLOGY_WOODWORM_SPRAY: TreatmentMethodology = {
  id: 'woodworm_microtec_spray',
  title: 'Treatment Methodology — Microtec Spray Application',
  intro:
    'Where woodworm infestation has been identified, the following treatment sequence will be followed:',
  steps: [
    'Identification of affected timbers and extent of infestation',
    'Assessment of structural integrity of affected timbers',
    'Preparation of treatment area — clearing of loose debris, removal of dust and cobwebs',
    'Application of micro-emulsion insecticide treatment (permethrin-based) to all accessible timbers using low-pressure spray equipment',
    'Application of insecticidal paste to timbers where spray access is restricted',
    'Treatment of all flight holes and surrounding timber surfaces',
    'Issue of treatment guarantee certificate',
  ],
}

// R16: Standard Anobium punctatum description.
// Shown when Common Furniture Beetle is identified, or as default general information
// when no species has been identified (Anobium accounts for the majority of UK infestations).
const ANOBIUM_DESCRIPTION =
  'The Common Furniture Beetle (Anobium punctatum) is the most frequently encountered wood-boring insect in the UK. Adult beetles are 3–5mm in length, and evidence of infestation includes small circular flight holes (1–2mm diameter) and fine bore dust (frass).'

const WOODWORM_SAFETY_POINTS = [
  'The property (or treated area) must be vacated during treatment and for a minimum of 1 hour after completion.',
  'All windows and doors must be opened for ventilation once the exclusion period has ended.',
  'Pets must be removed from the property during treatment. Aquariums and fish tanks must be covered and air pumps disconnected during treatment as the insecticide is toxic to aquatic life.',
  'Food preparation surfaces must be covered or cleaned after treatment.',
  'Any persons with respiratory conditions should consult their GP before re-entering treated areas.',
  "Children's toys and play equipment in treated areas should be cleaned before use.",
]

const WOODWORM_SPECIES_LABELS: Record<string, string | null> = {
  common_furniture_beetle: 'Common Furniture Beetle (Anobium punctatum)',
  deathwatch_beetle: 'Deathwatch Beetle (Xestobium rufovillosum)',
  house_longhorn: 'House Longhorn Beetle (Hylotrupes bajulus)',
  powderpost_beetle: 'Powderpost Beetle (Lyctus brunneus)',
  unknown: null,
}

const WOODWORM_STATUS_LABELS: Record<string, string> = {
  active: 'Active infestation identified — fresh exit holes and/or frass observed.',
  historic:
    'Infestation appears to be historic — no fresh exit holes or frass observed at the time of inspection.',
  uncertain:
    'Infestation status uncertain — further monitoring recommended to confirm activity.',
}

interface WoodwormTreatmentData {
  methodology: TreatmentMethodology
  safetyPoints: string[]
  speciesNote: { name: string; statusLabel: string } | null
  anobiumDescription: string | null
  beetleImage: { src: string; alt: string; attribution: string } | null
  equipmentImages: { src: string; alt: string; caption: string }[]
  loftInsulationNote: string | null
}

function buildWoodwormTreatmentContent(
  woodwormRooms: any[]
): { content: string; data: WoodwormTreatmentData } {
  // Collect unique identified species across rooms (excluding 'unknown')
  const speciesSet = new Set<string>()
  let firstStatus: string | null = null

  for (const room of woodwormRooms) {
    const ww = room.room_data?.woodworm as WoodwormRoomData | undefined
    if (!ww) continue
    if (ww.species_identified && ww.species_identified !== 'unknown') {
      speciesSet.add(ww.species_identified)
    }
    if (!firstStatus && ww.infestation_status) {
      firstStatus = ww.infestation_status
    }
  }

  const speciesNames = Array.from(speciesSet)
    .map((s) => WOODWORM_SPECIES_LABELS[s])
    .filter(Boolean) as string[]

  const speciesNote =
    speciesNames.length > 0 && firstStatus
      ? {
          name: speciesNames.join(' / '),
          statusLabel:
            WOODWORM_STATUS_LABELS[firstStatus] ??
            'Infestation status not recorded.',
        }
      : null

  // Plain text fallback for PDF and edit mode
  const methodologySteps = METHODOLOGY_WOODWORM_SPRAY.steps
    .map((s, i) => `${i + 1}. ${s}`)
    .join('\n')
  const safetyText = WOODWORM_SAFETY_POINTS.map((p) => `• ${p}`).join('\n')

  // R16: Include Anobium description when Common Furniture Beetle was identified,
  // or as default general information when no species was recorded (Anobium punctatum
  // accounts for the vast majority of UK domestic infestations).
  const hasAnobium = speciesSet.has('common_furniture_beetle')
  const noSpeciesRecorded = speciesSet.size === 0
  const showAnobium = hasAnobium || noSpeciesRecorded
  const anobiumText = showAnobium ? `\n\n${ANOBIUM_DESCRIPTION}` : ''

  const speciesText = speciesNote
    ? `\n\nSPECIES IDENTIFICATION\nSpecies: ${speciesNote.name}\n${speciesNote.statusLabel}${anobiumText}`
    : anobiumText

  // Beetle reference image — shown alongside Anobium description
  const beetleImage = showAnobium
    ? {
        src: '/images/woodworm/beetle-anobium-punctatum.jpg',
        alt: 'Common Furniture Beetle (Anobium punctatum)',
        attribution: 'Image: CSIRO, CC BY 3.0',
      }
    : null

  // Treatment equipment reference images — always included
  const equipmentImages = [
    {
      src: '/images/woodworm/protective-clothing.jpg',
      alt: 'Protective clothing worn during treatment',
      caption: 'Protective Clothing',
    },
    {
      src: '/images/woodworm/spray-equipment.jpg',
      alt: 'Spray equipment used for timber treatment',
      caption: 'Spray Application Equipment',
    },
    {
      src: '/images/woodworm/fogging-application.jpg',
      alt: 'Fogging treatment being applied to timber',
      caption: 'Fogging Application',
    },
  ]

  // Loft insulation handling note — conditional on loft insulation work
  let loftInsulationNote: string | null = null
  const hasLoftInsulation = woodwormRooms.some((room) => {
    const ww = room.room_data?.woodworm as WoodwormRoomData | undefined
    return ww && (ww.loft_insulation_area || 0) > 0
  })
  if (hasLoftInsulation) {
    const hasLifting = woodwormRooms.some((room) => {
      const ww = room.room_data?.woodworm as WoodwormRoomData | undefined
      return ww?.include_lifting_loft_insulation
    })
    const hasRelaying = woodwormRooms.some((room) => {
      const ww = room.room_data?.woodworm as WoodwormRoomData | undefined
      return ww?.include_relaying_loft_insulation
    })
    let noteText = 'Where loft insulation is present in areas requiring treatment, the insulation will need to be lifted to allow full access to roof timbers and the loft floor area.'
    if (hasLifting && hasRelaying) {
      noteText += ' Our quotation includes for the careful lifting of existing loft insulation prior to treatment and relaying of insulation once treatment works are complete.'
    } else if (hasLifting) {
      noteText += ' Our quotation includes for the careful lifting of existing loft insulation prior to treatment. Relaying of insulation is not included and should be arranged separately.'
    } else {
      noteText += ' The lifting and relaying of loft insulation is not included within our quotation and should be arranged separately by the customer.'
    }
    loftInsulationNote = noteText
  }

  const loftText = loftInsulationNote ? `\n\nLOFT INSULATION\n${loftInsulationNote}` : ''

  const content =
    `${METHODOLOGY_WOODWORM_SPRAY.title}\n\n` +
    `${METHODOLOGY_WOODWORM_SPRAY.intro}\n\n` +
    `${methodologySteps}\n\n` +
    `---\n\n` +
    `IMPORTANT SAFETY INFORMATION — Exclusion Zone\n\n` +
    `${safetyText}` +
    speciesText +
    loftText

  return {
    content,
    data: {
      methodology: METHODOLOGY_WOODWORM_SPRAY,
      safetyPoints: WOODWORM_SAFETY_POINTS,
      speciesNote,
      anobiumDescription: showAnobium ? ANOBIUM_DESCRIPTION : null,
      beetleImage,
      equipmentImages,
      loftInsulationNote,
    },
  }
}

function buildTreatmentMethodologyContent(
  dampRooms: any[],
  timberRooms: any[]
): { content: string; data: { methodologies: TreatmentMethodology[] } } | null {
  const methodologies: TreatmentMethodology[] = []

  // Damp: check wall treatments and DPC type
  const hasMembraneWalls = dampRooms.some(
    (r) => (r.room_data as any)?.damp?.wall_treatment === 'membrane'
  )
  const hasTankingWalls = dampRooms.some(
    (r) => (r.room_data as any)?.damp?.wall_treatment === 'tanking'
  )
  const hasDpcInjection = dampRooms.some(
    (r) =>
      (r.room_data as any)?.damp?.dpc_required === true &&
      (r.room_data as any)?.damp?.dpc_type === 'traditional'
  )
  // Warmline is independent of wall_treatment — it can be the sole treatment
  // or sit alongside membrane/tanking (review pt 4)
  const hasWarmline =
    dampRooms.some(
      (r) => (((r.room_data as any)?.damp?.warmline_insulation_area as number) || 0) > 0
    ) ||
    timberRooms.some(
      (r) =>
        (((r.room_data?.timber_decay as TimberRoomData)?.warmline_wall_area as number) || 0) > 0
    )

  if (hasMembraneWalls) methodologies.push(METHODOLOGY_MEMBRANE)
  if (hasTankingWalls) methodologies.push(METHODOLOGY_TANKING)
  if (hasWarmline) methodologies.push(METHODOLOGY_WARMLINE)
  if (hasDpcInjection) methodologies.push(METHODOLOGY_DPC_INJECTION)

  // Timber: check fungal findings
  const hasDryRot = timberRooms.some(
    (r) =>
      (r.room_data?.timber_decay as TimberRoomData)?.fungal_findings?.includes('dry_rot')
  )
  const hasWetRot = timberRooms.some(
    (r) =>
      (r.room_data?.timber_decay as TimberRoomData)?.fungal_findings?.includes('wet_rot')
  )

  if (hasDryRot) methodologies.push(METHODOLOGY_DRY_ROT)
  if (hasWetRot) methodologies.push(METHODOLOGY_WET_ROT)

  if (methodologies.length === 0) return null

  // Plain text fallback for edit mode and PDF
  const textParts = methodologies.map((m) => {
    const stepsText = m.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')
    return `${m.title}\n\n${m.intro}\n\n${stepsText}`
  })
  const content = textParts.join('\n\n---\n\n')

  return { content, data: { methodologies } }
}

// =============================================================================
// Section Builder Helper
// =============================================================================

function buildSection(
  key: string,
  title: string,
  type: ReportSectionType,
  contentSource: ContentSource,
  content: string,
  data: Record<string, unknown> = {},
  sectionPhotos: string[] = [],
  subSections?: ReportSection[]
): ReportSection {
  return {
    key,
    title,
    type,
    content,
    content_source: contentSource,
    is_edited: false,
    data,
    photos: sectionPhotos,
    sub_sections: subSections,
  }
}

// =============================================================================
// Main Report Generation — Direct Field Mapping
// =============================================================================

export interface NarrativeRequest {
  key: string
  prompt: string
  context: string
}

export type Narrate = (
  surveyId: string,
  sections: NarrativeRequest[]
) => Promise<{ key: string; content: string; error?: string }[]>

const narrateViaApi: Narrate = async (surveyId, sections) => {
  // Relative URL: this runs in the browser; an absolute URL built from
  // NEXT_PUBLIC_SITE_URL silently pointed at localhost:3000 when the env
  // var was missing at build time, so the request never reached the app.
  const response = await fetch(`/api/generate-report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ surveyId, sections }),
  })
  if (!response.ok) return []
  return (await response.json()).sections
}

export async function generateReport(
  surveyId: string,
  supabaseOverride?: any,
  options?: { replaceReportId?: string; narrate?: Narrate }
): Promise<SurveyReport> {
  const supabase = supabaseOverride || getSupabase()
  if (!supabase) {
    throw new Error('Supabase client not available')
  }

  // 1. LOAD ALL DATA
  const { data: survey, error: surveyError } = await supabase
    .from('surveys')
    .select('*')
    .eq('id', surveyId)
    .single()

  if (surveyError || !survey) {
    throw new Error(`Failed to load survey: ${surveyError?.message}`)
  }

  // Load company profile for report content
  const { data: profileData } = await supabase
    .from('company_profile')
    .select('*')
    .single()
  const profile = profileData as CompanyProfile | null

  const { wizardData, rooms } = await loadWizardData(surveyId, supabase)
  const sd = wizardData.site_details
  const ext = wizardData.external_inspection
  const aw = wizardData.additional_works

  let customer: Customer | null = null
  if (survey.customer_id) {
    const { data } = await supabase
      .from('customers')
      .select('*')
      .eq('id', survey.customer_id)
      .single()
    customer = data as Customer | null
  }

  let surveyor: Surveyor | null = null
  if (survey.surveyor_id) {
    const { data } = await supabase
      .from('user_profiles')
      .select('id, user_id, display_name, email, phone, qualifications, is_active, created_at, updated_at')
      .eq('id', survey.surveyor_id)
      .single()
    if (data) {
      surveyor = {
        id: data.id,
        user_id: data.user_id,
        full_name: data.display_name,
        email: data.email,
        phone: data.phone ?? null,
        qualifications: data.qualifications ?? null,
        availability: data.is_active,
        created_at: data.created_at,
        updated_at: data.updated_at,
      }
    }
  }

  // Fallback surveyor name from wizard data (when no DB surveyor record exists)
  const sdAny = sd as any
  const fallbackSurveyorName: string | null =
    !surveyor && sdAny?.surveyor_name ? (sdAny.surveyor_name as string) : null

  const photos = await loadSurveyPhotos(surveyId, supabase)

  // Filter rooms by issue type
  const dampRooms = rooms.filter((r) => r.issues_identified?.includes('damp'))
  const condensationRooms = rooms.filter((r) =>
    r.issues_identified?.includes('condensation')
  )
  const timberRooms = rooms.filter((r) =>
    r.issues_identified?.includes('timber_decay')
  )
  const woodwormRooms = rooms.filter((r) =>
    r.issues_identified?.includes('woodworm')
  )

  // Load template ID for report record
  const surveyType = primarySurveyTypeFromTags(survey.survey_tags)
  const template = await loadDefaultTemplate(surveyType, supabase)
  const templateId = template?.id || 'no-template'

  // 2. RUN ROOMS LOOP EARLY — builds roomSubSections + llmContextParts
  //    Must run before section pushing so executive_summary LLM call has context.
  const roomSubSections: ReportSection[] = []
  const llmContextParts: string[] = []
  // Raw dictation-style surveyor notes are polished by the LLM in the same
  // batched request as the executive summary; raw text is kept as fallback
  // and preserved in section data.raw_notes
  const polishTargets: Array<{ key: string; sectionKey: string | null; raw: string }> = []
  // Track assigned photo IDs so each photo appears in at most one room section.
  // Recovered photos have room_id = null, so they fall back to step-based matching.
  const assignedPhotoIds = new Set<string>()

  for (const room of rooms) {
    if (!room.issues_identified || room.issues_identified.length === 0) continue

    const dampData = room.room_data?.damp as any
    const roomTitle = `${room.name} — ${formatFloorLevel(room.floor_level)}`

    // Use surveyor's observation text if available
    let roomContent = room.findings || ''
    if (roomContent.trim()) {
      polishTargets.push({
        key: `polish_room_${room.id}`,
        sectionKey: `room_${room.id}`,
        raw: roomContent.trim(),
      })
    }
    if (!roomContent && dampData) {
      roomContent = `Inspection of this room identified ${room.issues_identified.join(', ')} issues requiring attention.`
    }
    if (!roomContent) {
      roomContent = `${room.issues_identified.join(', ')} issues identified.`
    }

    // a. DAMP: Build wall table data
    //
    // TODO DATA GAP [R10]: DampRoomData has no plaster defect type fields.
    // The workbooks document specific plaster defects: shadow banding, salt efflorescence
    // (salting), loss of key, and blown plaster. DampRoomData only captures treatment areas
    // (stud_wall_area, plasterboard_area, skim_area) — not the defect classification.
    // To enable per-room plaster defect findings, add to DampRoomData:
    //   plaster_defects?: Array<'shadow_banding' | 'efflorescence' | 'loss_of_key' | 'blown_plaster'>
    // and capture in the wizard damp room form. Once available, include in roomContent
    // and the wall data object for display in the Affected Areas table.
    const walls: any[] = []
    if (dampData?.walls && Array.isArray(dampData.walls)) {
      const treatmentCode = dampData.wall_treatment
      for (const wall of dampData.walls) {
        const length = wall.length || 0
        const height = wall.height || 0
        const area = length * height

        const wallEntry: any = {
          wall_position: wall.name || wall.wall_position || 'Wall',
          treatment_area_length: length.toString(),
          treatment_area_height: height.toString(),
          treatment_area_m2: area > 0 ? area.toFixed(1) : '0',
          treatment_type: getTreatmentLabel(treatmentCode),
        }

        // Handle moisture readings (array of MoistureReading objects)
        if (
          wall.moisture_readings &&
          Array.isArray(wall.moisture_readings) &&
          wall.moisture_readings.length > 0
        ) {
          const readings = wall.moisture_readings.map((r: any) =>
            typeof r === 'number' ? r : r.reading || 0
          )
          const maxReading = Math.max(...readings)
          if (maxReading > 0) {
            wallEntry.moisture_reading = `${maxReading}% WME`
          }
        }

        walls.push(wallEntry)
      }
    }

    // Build the room data object — includes all issue types present in the room
    // Determine highest urgency across all issue types in this room
    const rd = room.room_data
    const roomIssueUrgencies = [
      rd?.damp?.urgency,
      rd?.condensation?.urgency,
      rd?.timber_decay?.urgency,
      rd?.woodworm?.urgency,
    ].filter(Boolean) as string[]
    const roomUrgency = roomIssueUrgencies.includes('red')
      ? 'red'
      : roomIssueUrgencies.includes('amber')
        ? 'amber'
        : roomIssueUrgencies.length > 0
          ? 'green'
          : undefined

    const roomData: Record<string, unknown> = {
      room_name: room.name,
      floor_level: formatFloorLevel(room.floor_level),
      issues: room.issues_identified,
      walls: walls,
      rh_reading: (room.room_data as any)?.rh_reading ?? null,
      urgency: roomUrgency,
    }

    // Warmline composes with membrane/tanking and can also be the sole treatment (review pt 4)
    const warmlineSpecified = ((dampData?.warmline_insulation_area as number) || 0) > 0
    if (dampData && (walls.length > 0 || warmlineSpecified)) {
      const code = dampData.wall_treatment
      if (warmlineSpecified && (code === 'membrane' || code === 'tanking')) {
        roomData.treatment_type = `${getTreatmentLabel(code)} + Warmline internal wall insulation`
      } else if (warmlineSpecified) {
        roomData.treatment_type = 'Warmline internal wall insulation'
      } else {
        roomData.treatment_type = getTreatmentLabel(code)
      }
    }

    // b. CONDENSATION data
    if (room.issues_identified.includes('condensation')) {
      const condData = room.room_data?.condensation as CondensationRoomData | undefined
      roomData.condensation = {
        condensation_on_windows: condData?.condensation_on_windows || false,
        black_mould_present: condData?.black_mould_present || false,
        mould_severity: condData?.mould_severity || null,
        ventilation_adequate: condData?.ventilation_adequate || false,
        humidity_reading: condData?.humidity_reading || null,
        piv_recommended: condData?.piv_recommended || false,
        fan_recommended: condData?.fan_recommended || false,
        fan_count: condData?.fan_count || 0,
      }
    }

    // c. TIMBER DECAY data
    if (room.issues_identified.includes('timber_decay')) {
      const timberData = room.room_data?.timber_decay as TimberRoomData | undefined
      roomData.timber = {
        floor_type: timberData?.floor_type || null,
        floor_condition: timberData?.floor_condition || null,
        floor_access: timberData?.floor_access || null,
        sub_floor_inspected: timberData?.sub_floor_inspected || false,
        sub_floor_ventilation: timberData?.sub_floor_ventilation || null,
        joist_condition: timberData?.joist_condition || null,
        fungal_findings: timberData?.fungal_findings || [],
        fungal_treatment_area: timberData?.fungal_treatment_area || 0,
        timber_replacement_needed: timberData?.timber_replacement_needed || false,
        joist_entries: timberData?.joist_entries || [],
        flooring_type: timberData?.flooring_type || null,
        flooring_area: timberData?.flooring_area || 0,
        ceiling_affected: timberData?.ceiling_affected || false,
        ceiling_area: timberData?.ceiling_area || 0,
        // TODO DATA GAP [R11]: TimberRoomData.ceiling_affected is a boolean only.
        // The workbooks document 8 ceiling defect types per room (e.g. water staining,
        // cracking, sagging, collapse risk, rot, damp ingress, mould, missing material).
        // No detailed ceiling defect classification is currently captured by the wizard.
        // To enable detailed ceiling findings, add to TimberRoomData:
        //   ceiling_defect_types?: Array<'water_staining' | 'cracking' | 'sagging'
        //     | 'collapse_risk' | 'rot' | 'damp_ingress' | 'mould' | 'missing_material'>
        // and capture in the wizard timber room form.
      }
    }

    // d. WOODWORM data
    if (room.issues_identified.includes('woodworm')) {
      const woodwormData = room.room_data?.woodworm as WoodwormRoomData | undefined
      roomData.woodworm = {
        species_identified: woodwormData?.species_identified || null,
        infestation_status: woodwormData?.infestation_status || null,
        severity: woodwormData?.severity || null,
        structural_damage: woodwormData?.structural_damage || false,
        spray_floor_area: woodwormData?.spray_floor_area || 0,
        spray_timber_area: woodwormData?.spray_timber_area || 0,
        paste_treatment_area: woodwormData?.paste_treatment_area || 0,
      }
    }

    // Match photos to room — first try by room_id (includes new categories: room_id,
    // defect_evidence, meter_reading), then fall back to step for recovered photos
    // that have room_id = null. Legacy category names also accepted as fallback.
    // Each photo is claimed at most once.
    let matchedPhotos = photos.filter(
      (p) => p.room_id === room.id && !assignedPhotoIds.has(p.id)
    )
    if (matchedPhotos.length === 0) {
      matchedPhotos = photos.filter(
        (p) =>
          p.step === 'room_inspection' &&
          !assignedPhotoIds.has(p.id) &&
          [
            'room_id',
            'defect_evidence',
            'meter_reading',
            'damp_evidence',
            'room_general',
            'condensation_evidence',
            'timber_evidence',
            'woodworm_evidence',
          ].includes(p.category || '')
      )
    }
    for (const p of matchedPhotos) assignedPhotoIds.add(p.id)

    // Organise by category so the renderer can place them appropriately
    roomData.room_id_photo =
      matchedPhotos.find((p) => p.category === 'room_id')?.id || null
    roomData.defect_photos = matchedPhotos
      .filter((p) => p.category === 'defect_evidence')
      .map((p) => p.id)
    roomData.meter_photos = matchedPhotos
      .filter((p) => p.category === 'meter_reading')
      .map((p) => p.id)

    // All room photo IDs go in sub_section.photos for backward-compatible URL resolution
    const allRoomPhotoIds = matchedPhotos.map((p) => p.id)

    roomSubSections.push(
      buildSection(
        `room_${room.id}`,
        roomTitle,
        'findings' as ReportSectionType,
        'survey_data',
        roomContent,
        roomData,
        allRoomPhotoIds
      )
    )

    // Build context for executive summary LLM call
    const contextLines = [
      `Room: ${room.name} (${formatFloorLevel(room.floor_level)})`,
      `Issues: ${room.issues_identified.join(', ')}`,
      roomUrgency ? `Urgency: ${roomUrgency.toUpperCase()}` : '',
    ].filter(Boolean)
    if (room.findings) {
      contextLines.push(`Surveyor observation: ${room.findings}`)
    }
    if (walls.length > 0) {
      for (const w of walls) {
        contextLines.push(
          `- ${w.wall_position}: ${w.treatment_area_length}m × ${w.treatment_area_height}m (${w.treatment_area_m2}m²), Treatment: ${w.treatment_type}`
        )
      }
    }
    if (warmlineSpecified) {
      contextLines.push('Warmline DC internal wall insulation specified for this room')
    }
    // Condensation context
    if (room.issues_identified.includes('condensation')) {
      const condData = room.room_data?.condensation as CondensationRoomData | undefined
      if (condData) {
        contextLines.push(
          `Condensation: ${condData.black_mould_present ? 'Black mould present' : 'No mould'}, ventilation ${condData.ventilation_adequate ? 'adequate' : 'inadequate'}`
        )
      }
    }
    // Timber context
    if (room.issues_identified.includes('timber_decay')) {
      const timberData = room.room_data?.timber_decay as TimberRoomData | undefined
      if (timberData) {
        contextLines.push(
          `Timber: ${timberData.fungal_findings?.join(', ') || 'No fungal findings'}, floor condition: ${timberData.floor_condition || 'not assessed'}`
        )
      }
    }
    // Woodworm context
    if (room.issues_identified.includes('woodworm')) {
      const woodwormData = room.room_data?.woodworm as WoodwormRoomData | undefined
      if (woodwormData) {
        contextLines.push(
          `Woodworm: ${woodwormData.species_identified || 'Species unidentified'}, severity: ${woodwormData.severity || 'not assessed'}`
        )
      }
    }
    llmContextParts.push(contextLines.join('\n'))
  }

  // 2b. CALCULATE OVERALL URGENCY from room-level traffic lights
  const roomUrgencies: string[] = []
  for (const room of rooms) {
    if (!room.issues_identified || room.issues_identified.length === 0) continue
    const rd = room.room_data
    if (rd?.damp?.urgency) roomUrgencies.push(rd.damp.urgency)
    if (rd?.condensation?.urgency) roomUrgencies.push(rd.condensation.urgency)
    if (rd?.timber_decay?.urgency) roomUrgencies.push(rd.timber_decay.urgency)
    if (rd?.woodworm?.urgency) roomUrgencies.push(rd.woodworm.urgency)
  }
  if (ext?.urgency) roomUrgencies.push(ext.urgency)
  const overallUrgency: 'red' | 'amber' | 'green' = roomUrgencies.includes('red')
    ? 'red'
    : roomUrgencies.includes('amber')
      ? 'amber'
      : 'green'

  // 3. BUILD LLM CONTEXT AND CALL FOR EXECUTIVE SUMMARY
  const llmContext = [
    `Property: ${sd?.property_type || 'Unknown'}, ${sd?.construction_type?.replace(/_/g, ' ') || 'Unknown construction'}, built ${sd?.approx_build_year || 'unknown year'}.`,
    `Total rooms inspected: ${rooms.filter((r) => r.issues_identified?.length).length}`,
    `Total affected rooms: ${dampRooms.length} with damp, ${condensationRooms.length} with condensation, ${timberRooms.length} with timber decay, ${woodwormRooms.length} with woodworm.`,
    `Overall urgency status: ${overallUrgency.toUpperCase()} (${roomUrgencies.filter(u => u === 'red').length} red, ${roomUrgencies.filter(u => u === 'amber').length} amber, ${roomUrgencies.filter(u => u === 'green').length} green findings).`,
    '',
    'Room-by-room findings:',
    ...llmContextParts,
    '',
    ext?.notes?.trim() ? `External inspection notes: ${ext.notes.trim()}` : '',
    ext?.building_defects_found
      ? `External defects: ${ext.building_defects.map((d: string) => getDefectLabel(d)).join(', ')}`
      : 'No external defects noted.',
    ...(ext?.custom_defects ?? [])
      .filter((d) => d.title?.trim())
      .map((d) =>
        `Additional external defect: ${d.title.trim()}${d.description?.trim() ? ` — ${d.description.trim()}` : ''}`
      ),
    ext?.wall_tie_concern ? 'Wall tie concern identified.' : '',
    ext?.cracking_concern ? 'Structural cracking concern identified.' : '',
  ]
    .filter(Boolean)
    .join('\n')

  // External inspection notes join the polish batch (consumed in section 4)
  if (ext?.notes?.trim()) {
    polishTargets.push({ key: 'polish_external', sectionKey: null, raw: ext.notes.trim() })
  }

  const POLISH_PROMPT =
    "Rewrite the surveyor's raw field notes (the context below) into clear, professionally written prose for a customer-facing survey report. Correct punctuation, capitalisation and grammar, and write in complete sentences using the first person plural (\"we noted…\"). Keep every factual observation exactly as recorded — do not add findings, recommendations, or severity judgements that are not in the notes, and do not omit any observation. Expand informal abbreviations (dpc → damp proof course; wme → WME). Return only the rewritten text with no preamble."

  let execSummaryLlmText = ''
  const polishedByKey = new Map<string, string>()
  if (llmContextParts.length > 0 || polishTargets.length > 0) {
    try {
      const narrate = options?.narrate ?? narrateViaApi
      const generated = await narrate(surveyId, [
        ...(llmContextParts.length > 0
          ? [
              {
                key: 'executive_summary',
                prompt:
                  'Write an executive summary for this survey report in 2 paragraphs. Paragraph 1: Briefly summarise the key findings — which rooms are affected, what issues were identified, and what treatment has been specified. Be specific with room names and treatments. Paragraph 2: Explain why these works should be carried out promptly — reference the risks of delay (further deterioration, increased repair costs, potential health risks from damp/mould). Keep the tone professional and authoritative but not alarmist. Do NOT quote any measurements, dimensions, areas, volumes, or linear metres in the text — this summary is customer-facing and company policy is to omit all quantities; describe the extent of the problem qualitatively instead. Moisture readings (% WME) may be quoted.',
                context: llmContext,
              },
            ]
          : []),
        ...polishTargets.map((t) => ({
          key: t.key,
          prompt: POLISH_PROMPT,
          context: t.raw,
        })),
      ])

      if (generated) {
        const match = generated?.find((s) => s.key === 'executive_summary')
        if (match && !match.error) {
          execSummaryLlmText = match.content
        }
        for (const target of polishTargets) {
          const polished = generated?.find((s) => s.key === target.key)
          if (polished && !polished.error && polished.content?.trim()) {
            polishedByKey.set(target.key, polished.content.trim())
          }
        }
      }
    } catch (err) {
      console.error('LLM call failed for executive summary:', err)
    }
  }

  // Substitute polished narrative into the already-built room sections; the
  // raw dictation is preserved in data.raw_notes. On any LLM failure the raw
  // text simply remains in place.
  for (const target of polishTargets) {
    if (!target.sectionKey) continue
    const polished = polishedByKey.get(target.key)
    if (!polished) continue
    const section = roomSubSections.find((s) => s.key === target.sectionKey)
    if (section) {
      section.content = polished
      section.data = { ...(section.data ?? {}), raw_notes: target.raw }
    }
  }

  const llmSucceeded = !!execSummaryLlmText
  const execSummaryContent = llmSucceeded
    ? execSummaryLlmText + '\n\n' + buildGuaranteeParagraph(profile!)
    : 'Executive summary to be reviewed.' + '\n\n' + buildGuaranteeParagraph(profile!)

  // 4. BUILD SECTIONS
  const surveyorName =
    surveyor?.full_name ||
    fallbackSurveyorName ||
    'Surveyor details to be confirmed'

  const sections: ReportSection[] = []

  // --- COVER ---
  sections.push(
    buildSection('cover', 'Survey Report', 'cover', 'survey_data', 'Cover page', {
      client_name: customer
        ? `${customer.first_name} ${customer.last_name}`
        : 'Client name not available',
      site_address: customer?.address_line1 || '',
      site_address_line2: customer?.address_line2 || '',
      site_city: customer?.city || '',
      site_county: customer?.county || '',
      site_postcode: customer?.postcode || '',
      inspection_date: sd?.inspection_date || '',
      weather_conditions: sd?.weather_conditions || '',
      temperature_c: sd?.temperature_c || '',
      prepared_by: surveyorName,
    })
  )

  // --- ABOUT US ---
  sections.push(
    buildSection(
      'about_us',
      `About ${profile?.name || 'Our Company'}`,
      'boilerplate',
      'template',
      profile?.about_us_text || ''
    )
  )

  // --- THE SURVEY ---
  sections.push(
    buildSection(
      'survey_context',
      'The Survey',
      'boilerplate',
      'template',
      // Fallback chain ends at the enquiry's reported problem, which
      // conversion copies onto surveys.reported_problem — without it,
      // converted enquiries always produced an empty reported defect
      buildSurveyContextText(
        wizardData.reported_defect ||
          (sd as any)?.reported_defect ||
          survey.reported_problem ||
          ''
      )
    )
  )

  // --- THE PROPERTY ---
  // Get the first street view photo from the site_details step
  const streetViewPhoto = photos.find(
    (p) => p.step === 'site_details' && (p.category === 'street_view' || p.category === 'building_exterior')
  )
  const propertyPhotos = streetViewPhoto ? [streetViewPhoto.id] : []

  sections.push(
    buildSection(
      'property',
      'The Property',
      'property',
      'survey_data',
      'Property details',
      {
        property_type: sd?.property_type || '',
        construction_type: sd?.construction_type || '',
        approx_build_year: sd?.approx_build_year || '',
      },
      propertyPhotos
    )
  )

  // --- EXECUTIVE SUMMARY ---
  sections.push(
    buildSection(
      'executive_summary',
      'Executive Summary',
      'findings',
      llmSucceeded ? 'llm_generated' : 'template',
      execSummaryContent,
      {
        overall_urgency: overallUrgency,
        urgency_counts: {
          red: roomUrgencies.filter(u => u === 'red').length,
          amber: roomUrgencies.filter(u => u === 'amber').length,
          green: roomUrgencies.filter(u => u === 'green').length,
        },
      }
    )
  )

  // --- EXTERNAL INSPECTION ---
  const extSubSections: ReportSection[] = []
  let extContent = ''

  if (ext) {
    if (ext.building_defects_found && ext.building_defects?.length > 0) {
      const defectLabels = ext.building_defects.map((d: string) => getDefectLabel(d))

      // Classify defects into urgency tiers for workbook-accurate warning text
      const shortTermFound = ext.building_defects.filter((d: string) =>
        DEFECT_TIERS.short_term.has(d as any)
      )
      const guaranteeFound = ext.building_defects.filter((d: string) =>
        DEFECT_TIERS.guarantee.has(d as any)
      )
      const monitoringFound = ext.building_defects.filter((d: string) =>
        DEFECT_TIERS.monitoring.has(d as any)
      )

      let defectContent = `We noted the following building defects during our external inspection:\n\n${defectLabels.map((d: string) => ` - ${d}`).join('\n')}`

      if (shortTermFound.length > 0) {
        const labels = shortTermFound.map((d: string) => getDefectLabel(d)).join(', ')
        defectContent +=
          `\n\nShort-Term Attention Required (Within 3 Months)\n\n` +
          `The following defects are considered safety-critical and require urgent remedial works by a suitably qualified contractor: ${labels}. ` +
          `We strongly recommend these are attended to as a matter of priority, and ideally before our treatment works commence.`
      }

      if (guaranteeFound.length > 0) {
        const labels = guaranteeFound.map((d: string) => getDefectLabel(d)).join(', ')
        defectContent +=
          `\n\nAttention Required — May Affect Guarantee\n\n` +
          `The following defects should be attended to before or at the time of our treatment works: ${labels}. ` +
          `Failure to address these items may contribute to continuing moisture ingress and could affect the validity of any guarantee issued.`
      }

      if (monitoringFound.length > 0) {
        const labels = monitoringFound.map((d: string) => getDefectLabel(d)).join(', ')
        defectContent +=
          `\n\nMonitoring Recommended\n\n` +
          `The following defects are minor or cosmetic in nature and do not require immediate action: ${labels}. ` +
          `We recommend these are monitored and included as part of routine property maintenance.`
      }

      extSubSections.push(
        buildSection(
          'building_defects',
          'Building Defects',
          'findings',
          'survey_data',
          defectContent
        )
      )
    }

    // Custom defects (review pt 12) — surveyor-defined, beyond the preset
    // checklist. Each renders with its location, urgency and recommended
    // action; photos attach by stable id (category custom_defect_<id>).
    const customDefects = (ext.custom_defects ?? []).filter((d) => d.title?.trim())
    if (customDefects.length > 0) {
      const urgencyLabels: Record<string, string> = {
        immediate: 'Immediate attention required',
        short_term: 'Short-term attention required (within 3 months)',
        medium_term: 'Attention required within 6 months',
        long_term: 'Attention required within 12 months',
      }
      const locationLabels: Record<string, string> = {
        front: 'front elevation',
        rear: 'rear elevation',
        left_side: 'left side elevation',
        right_side: 'right side elevation',
        offshoot: 'offshoot',
        other: 'location as described',
      }

      const defectBlocks = customDefects.map((d) => {
        const parts: string[] = []
        const title = d.location
          ? `${d.title.trim()} — ${locationLabels[d.location] ?? d.location}`
          : d.title.trim()
        parts.push(` - ${title}`)
        if (d.description?.trim()) parts.push(`   ${d.description.trim()}`)
        if (d.urgency && urgencyLabels[d.urgency]) parts.push(`   ${urgencyLabels[d.urgency]}.`)
        if (d.action?.trim()) parts.push(`   Recommended action: ${d.action.trim()}`)
        return parts.join('\n')
      })

      const customDefectPhotoIds = photos
        .filter((p) => (p.category ?? '').startsWith('custom_defect_'))
        .map((p) => p.id)

      extSubSections.push(
        buildSection(
          'custom_defects',
          'Additional Defects Noted',
          'findings',
          'survey_data',
          `In addition, our surveyor noted the following defects during the external inspection:\n\n${defectBlocks.join('\n\n')}`,
          {},
          customDefectPhotoIds
        )
      )
    }

    if (ext.wall_tie_concern) {
      extSubSections.push(
        buildSection(
          'wall_ties',
          'Wall Ties',
          'findings',
          'survey_data',
          'Our surveyor noted lateral cracks within the render/mortar beds, this is often a sign of decayed wall ties. We would recommend a wall tie survey be carried out by a specialist contractor to determine whether remedial wall tie replacement is required.'
        )
      )
    }

    if (ext.cracking_concern) {
      extSubSections.push(
        buildSection(
          'cracking',
          'Cracking To Walls',
          'findings',
          'survey_data',
          'Our surveyor noted lateral/stepped cracks within the render/mortar beds, this is often a sign of movement within the structure of a building. We would recommend further investigation by a structural engineer to determine the cause and extent of any movement.'
        )
      )
    }

    // Ground levels: driven by the surveyor's checklist finding and/or
    // specified drainage works. When neither exists the subsection is omitted
    // entirely — the report must never assert "no issues" it didn't assess
    // (a raised-notes vs "no issues" contradiction shipped to a customer).
    const highGroundLevels = ext.building_defects?.includes('high_ground_levels') ?? false
    const drainageSpecified = (aw?.aco_drain_length || 0) > 0 || (aw?.french_drain_length || 0) > 0
    if (highGroundLevels || drainageSpecified) {
      const groundParts: string[] = []
      if (highGroundLevels) {
        groundParts.push(
          'External ground levels were found to be at or above the level of the damp proof course, which can contribute to damp ingress.'
        )
      }
      if (drainageSpecified) {
        groundParts.push(
          'We recommend the installation of drainage to reduce ground water levels adjacent to the property.'
        )
      } else {
        groundParts.push(
          'We recommend that external ground levels are reduced to below the level of the damp proof course where practicable.'
        )
      }
      extSubSections.push(
        buildSection(
          'ground_levels',
          'External Ground Levels',
          'findings',
          'survey_data',
          groundParts.join(' ')
        )
      )
    }
  }

  // Surveyor observation notes always take priority as top-level content
  // (LLM-polished when the batch call succeeded, raw otherwise)
  if (ext?.notes?.trim()) {
    extContent = polishedByKey.get('polish_external') ?? ext.notes.trim()
  } else if (ext && !ext.building_defects_found) {
    extContent =
      'No significant building defects were noted during our external inspection.'
  }

  // If no external inspection data at all, set a default
  if (!extContent && extSubSections.length === 0) {
    extContent = 'External inspection details to be completed.'
  }
  // If we have sub-sections but no top-level content, set a pass-through
  if (!extContent && extSubSections.length > 0) {
    extContent = 'See findings below.'
  }

  const extPhotos = photos
    .filter(
      (p) =>
        p.category === 'external_inspection' ||
        p.category === 'building_defect' ||
        p.category === 'external_defect'
    )
    .map((p) => p.id)

  sections.push(
    buildSection(
      'external_inspection',
      'External Inspection',
      'findings',
      'survey_data',
      extContent,
      {},
      extPhotos,
      extSubSections
    )
  )

  // --- INACCESSIBLE AREAS ---
  // Documents areas that could not be fully inspected, protecting the surveyor
  // professionally. The workbooks list specific reasons (heavy furniture, fitted
  // carpets, wall-to-wall units, tiling) with a standard supplementary disclaimer.
  //
  // TODO DATA GAP [R9]: The wizard has no general room-level access limitation field.
  // The only access data captured is TimberRoomData.floor_access ('full'|'partial'|'none'),
  // which only applies to rooms with timber decay issues. A general access_limitation field
  // (with reason: furniture | carpet | units | tiling | other) should be added to SurveyRoomRow
  // so all rooms can report access constraints regardless of issue type.
  //
  // Current implementation: uses timber floor_access as a proxy for access limitations.
  // When floor_access is 'partial' or 'none' in a timber room, that room is listed here.
  const inaccessibleRooms = rooms.filter((r) => {
    const timberData = r.room_data?.timber_decay as TimberRoomData | undefined
    return timberData?.floor_access === 'partial' || timberData?.floor_access === 'none'
  })

  let inaccessibleContent = ''
  if (inaccessibleRooms.length > 0) {
    const roomLines = inaccessibleRooms.map((r) => {
      const timberData = r.room_data?.timber_decay as TimberRoomData | undefined
      const accessLevel = timberData?.floor_access === 'none' ? 'No access' : 'Partial access only'
      return ` - ${r.name} (${formatFloorLevel(r.floor_level)}): ${accessLevel} — floor inspection restricted`
    })
    inaccessibleContent =
      `The following areas could not be fully inspected due to the conditions noted at the time of our visit:\n\n${roomLines.join('\n')}\n\n` +
      `Should these areas become accessible in the future, a supplementary inspection is recommended to ensure a complete assessment of the property.`
  } else {
    // Standard professional disclaimer even when no specific access issues are recorded.
    // The wizard does not capture general access limitations (furniture, carpets, fitted units,
    // tiling) — any such areas inspected through limited access would not appear here.
    inaccessibleContent =
      `Our inspection covered all areas of the property accessible at the time of the survey. ` +
      `Areas concealed behind fitted furniture, wall-to-wall units, floor coverings or permanent fixtures were not inspected and are not covered by our findings. ` +
      `Should any such areas become accessible, a supplementary inspection is recommended.`
  }

  sections.push(
    buildSection(
      'inaccessible_areas',
      'Inaccessible Areas',
      'findings',
      'survey_data',
      inaccessibleContent
    )
  )

  // --- DPC FINDINGS ---
  // Four variants depending on DPC status identified during the survey:
  //   Variant 1 — Original DPC adequate: damp rooms surveyed, no treatment required.
  //   Variant 2 — Previous chemical DPC found: evidence of prior third-party injection.
  //               TODO: requires a new wizard field (e.g. `dpc_status` on ExternalInspection
  //               or DampRoomData) to distinguish from "original adequate". Not yet captured.
  //   Variant 3 — Chemical injection DPC recommended: BBA-approved cream injection.
  //   Variant 4 — Digital DPC recommended: Mursec Eco electro-osmotic system.
  const hasDpcRequired = dampRooms.some(
    (r) => r.room_data?.damp?.dpc_required === true
  )
  let dpcContent = ''
  if (hasDpcRequired) {
    // Variants 3 & 4: DPC treatment is required — select type from surveyed rooms
    const dpcRooms = dampRooms.filter(
      (r) => r.room_data?.damp?.dpc_required === true
    )
    const dpcTypes = new Set(
      dpcRooms
        .map((r) => r.room_data?.damp?.dpc_type)
        .filter(Boolean)
    )
    if (dpcTypes.has('digital')) {
      // Variant 4 — Digital DPC (Mursec electro-osmotic system)
      dpcContent =
        'Based on our inspection findings, we recommend the installation of a Mursec Eco digital damp proof course system to the affected areas.'
    } else {
      // Variant 3 — Chemical injection DPC recommended
      dpcContent =
        'Based on our inspection findings, we recommend the installation of a new chemical damp proof course to the affected areas. This will be carried out using BBA-approved DPC injection cream applied to the mortar course at a minimum of 150mm above external ground level.'
    }
  } else if (dampRooms.length > 0) {
    // Variant 1 — Original DPC adequate (damp rooms were surveyed but no treatment required)
    dpcContent =
      'Evidence of the original damp proof course was identified during the survey. The DPC appears to be in adequate condition and functioning as intended. No remedial damp proofing treatment is recommended at this time.'
  }
  // Non-damp surveys (no dampRooms at all): dpcContent stays empty — section is hidden.

  sections.push(
    buildSection(
      'dpc_findings',
      'Damp Proof Course',
      'findings',
      'survey_data',
      dpcContent
    )
  )

  // --- SUB FLOOR VENTILATION ---
  // Show this section only when there's actual airbrick work proposed OR
  // timber rooms report sub-floor ventilation concerns.
  // Don't default to "no airbricks installed" when no data exists — that
  // assumption can contradict external inspection notes.
  //
  // TODO DATA GAP [R8]: The wizard captures total airbrick counts only
  // (airbrick_clean_count, airbrick_upgrade_count, airbrick_new_count).
  // It does not capture per-elevation counts (front/rear/left/right/offshoot).
  // The workbook format supports per-elevation breakdowns:
  //   "Existing airbricks noted: Front elevation — X, Rear elevation — X, ..."
  // To enable this, add per-elevation fields to AdditionalWorks:
  //   airbrick_front_count, airbrick_rear_count, airbrick_left_count,
  //   airbrick_right_count, airbrick_offshoot_count
  // and capture them in the wizard Step 5 (Additional Works) UI.
  const airbrickClean = aw?.airbrick_clean_count || 0
  const airbrickUpgrade = aw?.airbrick_upgrade_count || 0
  const airbrickNew = aw?.airbrick_new_count || 0
  const totalAirbricks = airbrickClean + airbrickUpgrade + airbrickNew

  // Check timber rooms for sub-floor ventilation assessment
  const ventilationConcerns = timberRooms.filter((r) => {
    const v = (r.room_data?.timber_decay as any)?.sub_floor_ventilation
    return v === 'inadequate' || v === 'blocked' || v === 'none'
  })

  let ventContent = ''
  if (totalAirbricks > 0) {
    // Build specific proposal text from the airbrick work items
    const parts: string[] = []
    if (airbrickClean > 0) {
      parts.push(
        `removal, cleaning and reinstallation of ${airbrickClean} existing airbrick(s)`
      )
    }
    if (airbrickUpgrade > 0) {
      parts.push(
        `upgrading of ${airbrickUpgrade} airbrick(s) to 225 x 150mm airbricks`
      )
    }
    if (airbrickNew > 0) {
      parts.push(
        `installation of ${airbrickNew} new 225 x 150mm airbrick(s)`
      )
    }
    ventContent =
      `We propose the following airbrick works: ${parts.join('; ')}. ` +
      'This will increase the airflow through the floor voids, reduce the humidity and the moisture content of linked timbers, which will greatly reduce the chances of attack by wood rotting fungi such as dry rot and wet rot.'
  } else if (ventilationConcerns.length > 0) {
    // Timber rooms flagged ventilation issues but no specific airbrick work proposed
    ventContent =
      'During our inspection, concerns were noted regarding the sub floor ventilation. We recommend that the existing airbricks are assessed and, where necessary, cleaned, upgraded or supplemented to ensure adequate airflow to the sub floor voids.'
  }
  // When no airbrick work and no ventilation concerns, section stays empty and is hidden

  sections.push(
    buildSection(
      'sub_floor_ventilation',
      'Sub Floor Ventilation',
      'findings',
      'survey_data',
      ventContent
    )
  )

  // --- INTERNAL INSPECTION / ROOM FINDINGS ---
  // The non-destructive note is hardcoded in the PDF renderer,
  // but we need non-empty content to pass the isSectionEmpty filter
  const roomFindingsContent =
    roomSubSections.length > 0
      ? 'Note: This was a non-destructive inspection. All findings are based on visual assessment, electronic moisture meter readings, digital laser thermometer readings and tactile examination of accessible surfaces.'
      : ''

  sections.push(
    buildSection(
      'room_findings',
      'Internal Inspection',
      'findings',
      'survey_data',
      roomFindingsContent,
      {},
      [],
      roomSubSections
    )
  )

  // --- CONDENSATION CAUSES ANALYSIS ---
  // Only included when condensation was found. Explains WHY condensation is occurring
  // based on room data, construction type, and additional works context.
  if (condensationRooms.length > 0) {
    const { content: causesContent, data: causesData } = buildCondensationCausesContent(
      condensationRooms,
      sd,
      aw
    )
    sections.push(
      buildSection(
        'condensation_causes',
        'Causes of Condensation',
        'findings',
        'survey_data',
        causesContent,
        causesData
      )
    )
  }

  // --- PARTY WALL ACT NOTIFICATION ---
  // Dry rot (Serpula lacrymans) can spread through masonry into adjoining properties,
  // engaging the Party Wall etc. Act 1996. Section is only shown when dry rot is found
  // in any timber room. When not triggered, empty content hides the section.
  const hasDryRot = timberRooms.some(
    (r) =>
      (r.room_data?.timber_decay as TimberRoomData)?.fungal_findings?.includes(
        'dry_rot'
      )
  )
  sections.push(
    buildSection(
      'party_wall_notification',
      'Party Wall Act — Notification',
      'findings',
      'survey_data',
      hasDryRot
        ? `Dry rot (Serpula lacrymans) has been identified during the course of our survey.\n\nUnlike wet rot, dry rot mycelium is capable of spreading through masonry and other inert materials into adjoining properties. Where treatment works are adjacent to or affect party walls, the provisions of the Party Wall etc. Act 1996 may be engaged — in particular Section 6, which governs works that could affect the structure of an adjoining property.\n\nThe property owner is advised to serve the appropriate notice on all affected adjoining owners before commencing any treatment or remedial works that affect or are adjacent to party walls. Failure to comply with the Act may result in legal liability to the adjoining owner.\n\nWe recommend that you seek independent legal advice regarding your obligations under the Party Wall etc. Act 1996 prior to instructing works. ${profile?.name || 'We'} can provide further guidance on the notification process on request.`
        : ''
    )
  )

  // --- SCOPE OF PROPOSED WORKS ---
  // Builds a detailed, numbered schedule of all works per room and property-wide.
  // Each room produces one entry grouping items for all issue types in that room.
  let scopeItemNumber = 1
  const roomWorks: any[] = []
  let totalAffectedArea = 0
  let hasStripOut = false

  for (const room of rooms) {
    if (!room.issues_identified || room.issues_identified.length === 0) continue

    const items: any[] = []

    // --- DAMP WORK ITEMS ---
    if (room.issues_identified.includes('damp')) {
      const dampData = room.room_data?.damp as any
      if (dampData?.walls && dampData.walls.length > 0) {
        const treatmentCode = dampData.wall_treatment
        let roomTotalArea = 0
        let roomTotalLength = 0
        for (const wall of dampData.walls) {
          roomTotalArea += (wall.length || 0) * (wall.height || 0)
          roomTotalLength += wall.length || 0
        }
        totalAffectedArea += roomTotalArea
        hasStripOut = true

        const areaStr = `${roomTotalArea.toFixed(1)}m²`
        const lengthStr = `${roomTotalLength.toFixed(1)} linear metres`

        if (treatmentCode === 'membrane') {
          items.push({ number: scopeItemNumber++, description: 'Remove existing plaster to affected walls', urgency: 'high', area: areaStr })
          items.push({ number: scopeItemNumber++, description: 'Remove skirting boards to affected areas', urgency: 'high', length: lengthStr })
          items.push({ number: scopeItemNumber++, description: 'Install cavity drain membrane system to affected walls', urgency: 'high', area: areaStr })
          items.push({ number: scopeItemNumber++, description: 'Fix new plasterboard to membrane and apply multi-finish skim plaster', urgency: 'high', area: areaStr })
        } else if (treatmentCode === 'injection') {
          items.push({ number: scopeItemNumber++, description: 'Strip existing plaster to affected area', urgency: 'high', area: areaStr })
          items.push({ number: scopeItemNumber++, description: 'Injection of chemical damp proof course to mortar course at 150mm above external ground level', urgency: 'high', length: lengthStr })
          items.push({ number: scopeItemNumber++, description: 'Apply renovation plaster to treated walls', urgency: 'high', area: areaStr })
        } else if (treatmentCode === 'tanking') {
          items.push({ number: scopeItemNumber++, description: 'Prepare substrate — remove existing plaster finishes to affected walls', urgency: 'high', area: areaStr })
          items.push({ number: scopeItemNumber++, description: 'Apply cementitious tanking system to affected walls', urgency: 'high', area: areaStr })
          items.push({ number: scopeItemNumber++, description: 'Apply renovation plaster to tanked surface', urgency: 'high', area: areaStr })
        } else {
          // Fallback for unrecognised treatment code
          items.push({ number: scopeItemNumber++, description: `Apply ${getTreatmentLabel(treatmentCode)} to affected walls`, urgency: 'high', area: areaStr })
        }
      }
      // Warmline DC — independent of wall_treatment; sole treatment or alongside membrane/tanking (review pt 4)
      if (((dampData?.warmline_insulation_area as number) || 0) > 0) {
        items.push({
          number: scopeItemNumber++,
          description: 'Install Warmline DC internal wall insulation system to the specified walls',
          urgency: 'high',
          area: `${(dampData.warmline_insulation_area as number).toFixed(1)}m²`,
        })
      }
    }

    // --- CONDENSATION WORK ITEMS ---
    // Per-room items only: mould treatment and extractor fans.
    // PIV is property-wide and handled in additional_works below.
    if (room.issues_identified.includes('condensation')) {
      const condData = room.room_data?.condensation as any
      if (condData) {
        if (condData.black_mould_present) {
          items.push({ number: scopeItemNumber++, description: 'Treat mould-affected surfaces with fungicidal wash', urgency: 'high' })
        }
        if (condData.fan_recommended && (condData.fan_count || 0) > 0) {
          items.push({ number: scopeItemNumber++, description: `Installation of ${condData.fan_count} extractor fan(s) to improve ventilation`, urgency: 'medium' })
        }
      }
    }

    // --- TIMBER DECAY WORK ITEMS ---
    if (room.issues_identified.includes('timber_decay')) {
      const timberData = room.room_data?.timber_decay as any
      if (timberData) {
        if (timberData.fungal_findings?.includes('dry_rot')) {
          items.push({ number: scopeItemNumber++, description: 'Cut out and remove all timber affected by dry rot including 300mm beyond visible decay', urgency: 'high' })
          hasStripOut = true
        }
        if (timberData.fungal_findings?.includes('wet_rot')) {
          items.push({ number: scopeItemNumber++, description: 'Cut out and remove all timber affected by wet rot including 300mm beyond visible decay', urgency: 'high' })
          hasStripOut = true
        }
        if ((timberData.fungal_treatment_area || 0) > 0) {
          const area = `${(timberData.fungal_treatment_area as number).toFixed(1)}m²`
          items.push({ number: scopeItemNumber++, description: 'Apply fungicidal spray treatment to all exposed masonry and timber', urgency: 'high', area })
          totalAffectedArea += timberData.fungal_treatment_area as number
        }
        if (timberData.timber_replacement_needed && timberData.joist_entries?.length > 0) {
          hasStripOut = true
          for (const joistEntry of timberData.joist_entries as Array<{ size: string; quantity: number; length: number }>) {
            items.push({ number: scopeItemNumber++, description: 'Supply and install replacement joists to match existing specification', urgency: 'high' })
          }
        }
        if ((timberData.flooring_area || 0) > 0) {
          const area = `${(timberData.flooring_area as number).toFixed(1)}m²`
          const flooringLabel = formatFlooringType(timberData.flooring_type)
          items.push({ number: scopeItemNumber++, description: `Supply and install replacement ${flooringLabel} flooring`, urgency: 'high', area })
          totalAffectedArea += timberData.flooring_area as number
          hasStripOut = true
        }
        if (timberData.ceiling_affected && (timberData.ceiling_area || 0) > 0) {
          const area = `${(timberData.ceiling_area as number).toFixed(1)}m²`
          items.push({ number: scopeItemNumber++, description: 'Renew ceiling to affected area', urgency: 'medium', area })
        }
        // Warmline DC wall IWI — timber workbook R73 (review pt 4)
        if ((timberData.warmline_wall_area || 0) > 0) {
          const area = `${(timberData.warmline_wall_area as number).toFixed(1)}m²`
          items.push({ number: scopeItemNumber++, description: 'Install Warmline DC internal wall insulation system to the specified walls', urgency: 'medium', area })
        }
      }
    }

    // --- WOODWORM WORK ITEMS ---
    if (room.issues_identified.includes('woodworm')) {
      const woodwormData = room.room_data?.woodworm as any
      if (woodwormData) {
        const severityUrgencyMap: Record<string, string> = { light: 'low', moderate: 'medium', severe: 'high' }
        const urgency = severityUrgencyMap[woodwormData.severity as string] || 'medium'
        if ((woodwormData.spray_floor_area || 0) > 0) {
          const area = `${(woodwormData.spray_floor_area as number).toFixed(1)}m²`
          items.push({ number: scopeItemNumber++, description: 'Apply insecticidal spray treatment to floor timbers', urgency, area })
          totalAffectedArea += woodwormData.spray_floor_area as number
        }
        if ((woodwormData.spray_timber_area || 0) > 0) {
          const area = `${(woodwormData.spray_timber_area as number).toFixed(1)}m²`
          items.push({ number: scopeItemNumber++, description: 'Apply insecticidal spray treatment to exposed structural timbers', urgency, area })
          totalAffectedArea += woodwormData.spray_timber_area as number
        }
        if ((woodwormData.paste_treatment_area || 0) > 0) {
          const area = `${(woodwormData.paste_treatment_area as number).toFixed(1)}m²`
          items.push({ number: scopeItemNumber++, description: 'Apply insecticidal paste treatment to affected timbers', urgency, area })
          totalAffectedArea += woodwormData.paste_treatment_area as number
        }
        if (woodwormData.structural_damage) {
          items.push({ number: scopeItemNumber++, description: 'Structural assessment required for timber members with significant insect damage', urgency: 'high' })
        }
      }
    }

    if (items.length > 0) {
      roomWorks.push({
        room_name: room.name,
        floor_level: formatFloorLevel(room.floor_level),
        items,
      })
    }
  }

  // Additional works — property-wide
  const scopeAdditionalWorks: any[] = []

  if (hasDpcRequired) {
    const totalDpcLen = dampRooms.reduce((sum, r) => {
      const dampData = r.room_data?.damp as any
      return sum + (dampData?.dpc_wall_length || 0)
    }, 0)
    scopeAdditionalWorks.push({
      number: scopeItemNumber++,
      description: 'Injection of chemical damp proof course to mortar bed at 150mm above external ground level',
      urgency: 'high',
      length: totalDpcLen > 0 ? `${totalDpcLen.toFixed(1)} linear metres` : undefined,
    })
  }

  if (hasStripOut) {
    scopeAdditionalWorks.push({
      number: scopeItemNumber++,
      description: 'Disposal of waste materials via licensed skip hire and transfer to licensed waste carrier',
      urgency: 'high',
    })
  }

  if (aw?.piv_count && aw.piv_count > 0) {
    scopeAdditionalWorks.push({
      number: scopeItemNumber++,
      description: `Installation of ${aw.piv_count} positive input ventilation (PIV) unit(s) to improve air quality and reduce condensation risk`,
      urgency: 'medium',
    })
  }

  if (totalAirbricks > 0) {
    scopeAdditionalWorks.push({
      number: scopeItemNumber++,
      description: `Installation of ${totalAirbricks} airbrick(s) to improve sub-floor ventilation`,
      urgency: 'medium',
    })
  }

  // R12 trigger: condensation survey that includes PIV or extractor fan installations.
  // PIV requires electrical connection; fans may also need rewiring to comply with BS 7671.
  const hasPivOrFan =
    condensationRooms.length > 0 &&
    ((aw?.piv_count || 0) > 0 ||
      condensationRooms.some(
        (r) =>
          (r.room_data?.condensation as CondensationRoomData | undefined)
            ?.fan_recommended
      ))

  // R12 — Electrical standards note (appended to content for PDF; also stored in data for styled web rendering)
  const ELECTRICAL_STANDARDS_NOTE =
    "Please note that the installation of ventilation equipment requires the electrical supply to meet current standards (BS 7671). If the property's electrical system does not meet current standards, remedial electrical work may be required prior to installation. This is not included in the quotation."

  // R13 — Asbestos awareness paragraph (triggered when any strip-out work is present)
  const ASBESTOS_NOTE =
    'Properties built before 2000 may contain asbestos-containing materials (ACMs). Where our works require disturbance of materials that may contain asbestos, a sampling and testing service is available. If asbestos-containing materials are identified, specialist removal will be arranged in accordance with the Control of Asbestos Regulations 2012 prior to the commencement of treatment works.'

  // Customer reinstatement responsibility — triggered when any damp treatment is present
  const REINSTATEMENT_RESPONSIBILITY_NOTE =
    'We will remove radiators and set aside, we will remove skirting boards and isolate electrical sockets to carry out specialist works. Customer to organise refitting of new skirting boards, retrofit sockets, and refit radiators at their own expense.'

  const hasDampTreatmentScope = dampRooms.length > 0

  let scopeContent =
    'The following schedule of works has been specified based on our survey findings. Works are listed by location and treatment sequence.'
  if (hasPivOrFan) {
    scopeContent += `\n\n${ELECTRICAL_STANDARDS_NOTE}`
  }
  if (hasStripOut) {
    scopeContent += `\n\n${ASBESTOS_NOTE}`
  }
  if (hasDampTreatmentScope) {
    scopeContent += `\n\n${REINSTATEMENT_RESPONSIBILITY_NOTE}`
  }

  sections.push(
    buildSection(
      'scope_of_works',
      'Scope of Proposed Works',
      'data',
      'survey_data',
      scopeContent,
      {
        room_works: roomWorks,
        additional_works: scopeAdditionalWorks,
        total_affected_area: `${totalAffectedArea.toFixed(1)}m²`,
        electrical_standards_note: hasPivOrFan ? ELECTRICAL_STANDARDS_NOTE : null,
        asbestos_note: hasStripOut ? ASBESTOS_NOTE : null,
        reinstatement_responsibility_note: hasDampTreatmentScope ? REINSTATEMENT_RESPONSIBILITY_NOTE : null,
      }
    )
  )

  // --- TREATMENT METHODOLOGY (damp / timber) ---
  // Detailed step-by-step treatment sequences for damp and timber surveys.
  // Only generated when at least one recognisable treatment type is present.
  // Not included for condensation (has its own causes section).
  if (dampRooms.length > 0 || timberRooms.length > 0) {
    const methodologyResult = buildTreatmentMethodologyContent(dampRooms, timberRooms)
    if (methodologyResult) {
      sections.push(
        buildSection(
          'treatment_methodology',
          'Treatment Methodology',
          'treatment',
          'template',
          methodologyResult.content,
          methodologyResult.data
        )
      )
    }
  }

  // --- WOODWORM TREATMENT METHODOLOGY & SAFETY INFORMATION ---
  // Separate section from damp/timber because it includes mandatory exclusion
  // zone / safety information that requires distinct visual treatment.
  if (woodwormRooms.length > 0) {
    const wwResult = buildWoodwormTreatmentContent(woodwormRooms)
    sections.push(
      buildSection(
        'woodworm_treatment_methodology',
        'Woodworm Treatment Methodology & Safety Information',
        'treatment',
        'template',
        wwResult.content,
        wwResult.data as unknown as Record<string, unknown>
      )
    )
  }

  // --- SURVEYOR ADDITIONAL COMMENTS ---
  // Only included when the surveyor has entered non-empty free text.
  // Stored in survey_data JSONB alongside other wizard fields.
  const surveyorComments = wizardData.surveyor_additional_comments?.trim() || ''
  if (surveyorComments) {
    sections.push(
      buildSection(
        'surveyor_comments',
        'Additional Comments From Surveyor',
        'findings',
        'survey_data',
        surveyorComments
      )
    )
  }

  // --- CLOSING SECTIONS ---
  sections.push(
    buildSection(
      'ancillary_items',
      'Ancillary Items',
      'boilerplate',
      'template',
      ANCILLARY_TEXT
    )
  )

  sections.push(
    buildSection(
      'extent_of_survey',
      'Extent of Survey',
      'boilerplate',
      'template',
      surveyType === 'damp'
        ? `${EXTENT_TEXT}\n\n${SOLID_FLOORS_DISCLAIMER}`
        : EXTENT_TEXT
    )
  )

  sections.push(
    buildSection(
      'payment_terms',
      'Payment Terms',
      'boilerplate',
      'template',
      PAYMENT_TEXT
    )
  )

  // --- SURVEYOR PROFILE ---
  sections.push(
    buildSection(
      'surveyor_profile',
      'Your Surveyor',
      'signature',
      'survey_data',
      surveyorName,
      {
        surveyor_name: surveyorName,
        surveyor_title: 'Surveyor',
        surveyor_credentials: surveyor?.qualifications || '',
        company_name: profile?.name || '',
      }
    )
  )

  // --- SKETCH PLAN ---
  const sketchPhotos = photos
    .filter((p) => p.category === 'sketch_plan')
    .map((p) => p.id)

  sections.push(
    buildSection(
      'sketch_plan',
      'Sketch Plan',
      'sketch',
      'surveyor_input',
      sketchPhotos.length === 0 && !survey.plan_svg_path
        ? 'Sketch plan to be provided by surveyor'
        : 'Sketch plan attached.',
      // Snapshot of the generated plan; an uploaded sketch wins over it
      sketchPhotos.length === 0 && survey.plan_svg_path
        ? { plan_svg_path: survey.plan_svg_path }
        : {},
      sketchPhotos
    )
  )

  // 5. SAVE REPORT TO DATABASE
  // Regeneration path: rebuild sections into the EXISTING report row, preserving
  // its identity (id, publish token, send history, created_at) so customer links
  // and the duplicate-send guard survive. Content returns to 'generated' for a
  // fresh office review; any manual section edits are replaced.
  if (options?.replaceReportId) {
    const now = new Date().toISOString()
    const { data: updated, error: updateError } = await supabase
      .from('survey_reports')
      .update({
        sections: sections as any,
        status: 'generated',
        generated_at: now,
        updated_at: now,
        reviewed_by: null,
        finalised_at: null,
      })
      .eq('id', options.replaceReportId)
      .select('*')
      .single()

    if (updateError || !updated) {
      throw new Error(`Failed to update report: ${updateError?.message}`)
    }

    return updated as SurveyReport
  }

  const reportId = crypto.randomUUID()
  const report: SurveyReport = {
    id: reportId,
    survey_id: surveyId,
    template_id: templateId,
    status: 'generated',
    sections,
    generated_at: new Date().toISOString(),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  const { error: insertError } = await supabase
    .from('survey_reports')
    .insert({
      id: report.id,
      survey_id: report.survey_id,
      template_id: report.template_id,
      status: report.status,
      sections: report.sections as any,
      generated_at: report.generated_at,
      created_at: report.created_at,
      updated_at: report.updated_at,
    })

  if (insertError) {
    throw new Error(`Failed to save report: ${insertError.message}`)
  }

  return report
}

// =============================================================================
// Regenerate Report — Full rebuild from the latest survey data
// =============================================================================

/**
 * Rebuilds an existing report's sections from the current survey data.
 * Used when wizard data (photos, comments, room findings) changed after the
 * report was generated. Preserves the report row's identity — publish token,
 * send history, created_at — and resets status to 'generated' for re-review.
 */
export async function regenerateReport(
  reportId: string,
  client: SupabaseClient<any, any, any> = getSupabase(),
  options?: { narrate?: Narrate }
): Promise<SurveyReport> {
  const supabase = client
  if (!supabase) {
    throw new Error('Supabase client not available')
  }

  const { data: existing, error } = await supabase
    .from('survey_reports')
    .select('survey_id')
    .eq('id', reportId)
    .single()

  if (error || !existing) {
    throw new Error(`Failed to load report: ${error?.message}`)
  }

  return generateReport(existing.survey_id, client, { replaceReportId: reportId, narrate: options?.narrate })
}

// =============================================================================
// Regenerate Section — Re-runs LLM for executive_summary
// =============================================================================

export async function regenerateSection(
  reportId: string,
  sectionKey: string
): Promise<ReportSection> {
  const supabase = getSupabase()
  if (!supabase) {
    throw new Error('Supabase client not available')
  }

  // Load report
  const { data: report, error: reportError } = await supabase
    .from('survey_reports')
    .select('*')
    .eq('id', reportId)
    .single()

  if (reportError || !report) {
    throw new Error(`Failed to load report: ${reportError?.message}`)
  }

  // Find current section in the report
  const currentSection = (report.sections as ReportSection[]).find(
    (s) => s.key === sectionKey
  )
  if (!currentSection) {
    throw new Error(`Section not found: ${sectionKey}`)
  }

  // Only executive_summary supports LLM regeneration
  if (sectionKey !== 'executive_summary') {
    return currentSection
  }

  // Load company profile for guarantee paragraph
  const { data: profileData } = await supabase
    .from('company_profile')
    .select('*')
    .single()
  const profile = profileData as CompanyProfile | null

  // Load survey data for context
  const { wizardData, rooms } = await loadWizardData(report.survey_id)
  const sd = wizardData.site_details
  const ext = wizardData.external_inspection

  const dampRooms = rooms.filter((r) => r.issues_identified?.includes('damp'))
  const condensationRooms = rooms.filter((r) =>
    r.issues_identified?.includes('condensation')
  )
  const timberRooms = rooms.filter((r) =>
    r.issues_identified?.includes('timber_decay')
  )
  const woodwormRooms = rooms.filter((r) =>
    r.issues_identified?.includes('woodworm')
  )

  // Build LLM context
  const llmContextParts: string[] = []
  for (const room of rooms) {
    if (!room.issues_identified || room.issues_identified.length === 0) continue

    const dampData = room.room_data?.damp as any
    const lines = [
      `Room: ${room.name} (${formatFloorLevel(room.floor_level)})`,
      `Issues: ${room.issues_identified.join(', ')}`,
    ]
    if (room.findings) {
      lines.push(`Surveyor observation: ${room.findings}`)
    }
    if (dampData?.walls && Array.isArray(dampData.walls)) {
      const treatmentCode = dampData.wall_treatment
      for (const wall of dampData.walls) {
        const length = wall.length || 0
        const height = wall.height || 0
        const area = length * height
        lines.push(
          `- ${wall.name || 'Wall'}: ${length}m × ${height}m (${area.toFixed(1)}m²), Treatment: ${getTreatmentLabel(treatmentCode)}`
        )
      }
    }
    if (((dampData?.warmline_insulation_area as number) || 0) > 0) {
      lines.push('Warmline DC internal wall insulation specified for this room')
    }
    if (room.issues_identified.includes('condensation')) {
      const condData = room.room_data?.condensation as CondensationRoomData | undefined
      if (condData) {
        lines.push(
          `Condensation: ${condData.black_mould_present ? 'Black mould present' : 'No mould'}, ventilation ${condData.ventilation_adequate ? 'adequate' : 'inadequate'}`
        )
      }
    }
    if (room.issues_identified.includes('timber_decay')) {
      const timberData = room.room_data?.timber_decay as TimberRoomData | undefined
      if (timberData) {
        lines.push(
          `Timber: ${timberData.fungal_findings?.join(', ') || 'No fungal findings'}, floor condition: ${timberData.floor_condition || 'not assessed'}`
        )
      }
    }
    if (room.issues_identified.includes('woodworm')) {
      const woodwormData = room.room_data?.woodworm as WoodwormRoomData | undefined
      if (woodwormData) {
        lines.push(
          `Woodworm: ${woodwormData.species_identified || 'Species unidentified'}, severity: ${woodwormData.severity || 'not assessed'}`
        )
      }
    }
    llmContextParts.push(lines.join('\n'))
  }

  const llmContext = [
    `Property: ${sd?.property_type || 'Unknown'}, ${sd?.construction_type?.replace(/_/g, ' ') || 'Unknown construction'}, built ${sd?.approx_build_year || 'unknown year'}.`,
    `Total affected rooms: ${dampRooms.length} with damp, ${condensationRooms.length} with condensation, ${timberRooms.length} with timber decay, ${woodwormRooms.length} with woodworm.`,
    '',
    'Room-by-room findings:',
    ...llmContextParts,
    '',
    ext?.notes?.trim() ? `External inspection notes: ${ext.notes.trim()}` : '',
    ext?.building_defects_found
      ? `External defects: ${ext.building_defects.map((d: string) => getDefectLabel(d)).join(', ')}`
      : 'No external defects noted.',
    ...(ext?.custom_defects ?? [])
      .filter((d) => d.title?.trim())
      .map((d) =>
        `Additional external defect: ${d.title.trim()}${d.description?.trim() ? ` — ${d.description.trim()}` : ''}`
      ),
    ext?.wall_tie_concern ? 'Wall tie concern identified.' : '',
    ext?.cracking_concern ? 'Structural cracking concern identified.' : '',
  ]
    .filter(Boolean)
    .join('\n')

  let newLlmText = ''

  try {
    // Relative URL — see generateReport(); absolute NEXT_PUBLIC_SITE_URL
    // fallback pointed browser fetches at localhost:3000 in production.
    const response = await fetch(`/api/generate-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        surveyId: report.survey_id,
        sections: [
          {
            key: 'executive_summary',
            prompt:
              'Write an executive summary for this survey report in 2 paragraphs. Paragraph 1: Briefly summarise the key findings — which rooms are affected, what issues were identified, and what treatment has been specified. Be specific with room names and treatments. Paragraph 2: Explain why these works should be carried out promptly — reference the risks of delay (further deterioration, increased repair costs, potential health risks from damp/mould). Keep the tone professional and authoritative but not alarmist. Do NOT quote any measurements, dimensions, areas, volumes, or linear metres in the text — this summary is customer-facing and company policy is to omit all quantities; describe the extent of the problem qualitatively instead. Moisture readings (% WME) may be quoted.',
            context: llmContext,
          },
        ],
      }),
    })

    if (response.ok) {
      const result = await response.json()
      const generated = result.sections as Array<{
        key: string
        content: string
        error?: string
      }>
      const match = generated?.find((s) => s.key === 'executive_summary')
      if (match && !match.error) {
        newLlmText = match.content
      }
    }
  } catch (err) {
    console.error('Error regenerating executive summary:', err)
  }

  const newContent = newLlmText
    ? newLlmText + '\n\n' + buildGuaranteeParagraph(profile!)
    : 'Executive summary to be reviewed.' + '\n\n' + buildGuaranteeParagraph(profile!)

  // Build updated section
  const newSection: ReportSection = {
    ...currentSection,
    content: newContent,
    is_edited: false,
  }

  // Update report in database
  const updatedSections = (report.sections as ReportSection[]).map((s) =>
    s.key === sectionKey ? newSection : s
  )

  await supabase
    .from('survey_reports')
    .update({
      sections: updatedSections as any,
      updated_at: new Date().toISOString(),
    })
    .eq('id', reportId)

  return newSection
}
