import FormModule from "../../../components/FormModule/FormModule";
import { JobProperties } from "../../shared/jobProperties";
import JobPropertiesFields from "../../shared/JobPropertiesFields";

export interface JobPropertiesModuleProps {
  value: JobProperties;
  onChange: (value: JobProperties) => void;
  /** Show the errors. Default false — flipped by step validation. */
  showErrors?: boolean;
  /** Mobile presentation (drawer lists, stacked rows). */
  mobile: boolean;
}

// The "Job properties" module of the "New job" form (Figma 17166-48347) — the
// heading over the shared fields.
export default function JobPropertiesModule({ value, onChange, showErrors = false, mobile }: JobPropertiesModuleProps) {
  return (
    <FormModule title="Job properties">
      <JobPropertiesFields value={value} onChange={onChange} showErrors={showErrors} mobile={mobile} />
    </FormModule>
  );
}
