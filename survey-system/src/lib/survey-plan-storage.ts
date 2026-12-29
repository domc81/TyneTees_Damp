// Where the generated sketch plan lives. surveys.plan_svg_path is a path in this
// bucket. It is not survey-photos because that bucket does not accept SVG.

export const PLAN_BUCKET = 'company-assets'

export function planFolder(surveyId: string): string {
  return `survey-plans/${surveyId}`
}

export function planPublicUrl(path: string): string {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PLAN_BUCKET}/${path}`
}
