<script lang="ts">
  import * as Select from '#lib/components/ui/select/index.js'
  import { coursePhaseLabels, coursePhases, type CoursePhase } from '#lib/schemas/courses.ts'
  import { cn } from '#lib/utils.ts'

  let {
    id,
    value = $bindable(),
    class: className
  }: { id: string; value: CoursePhase; class?: string } = $props()
</script>

<Select.Root type="single" {value} onValueChange={(next) => (value = next as CoursePhase)}>
  <Select.Trigger {id} class={cn('h-9 w-full sm:w-52', className)}>
    {coursePhaseLabels[value]}
  </Select.Trigger>
  <Select.Content>
    {#each coursePhases as phase (phase)}
      {@const label = coursePhaseLabels[phase]}
      <Select.Item value={phase} {label}>{label}</Select.Item>
    {/each}
  </Select.Content>
</Select.Root>
