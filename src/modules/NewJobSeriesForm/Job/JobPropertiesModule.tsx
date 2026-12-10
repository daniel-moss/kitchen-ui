import FormModule from "../../../components/FormModule/FormModule";
import { BranchMode, JobProperties } from "../../shared/jobProperties";
import JobPropertiesFields from "../../shared/JobPropertiesFields";

export interface JobPropertiesModuleProps {
  value: JobProperties;
  onChange: (value: JobProperties) => void;
  /** Show the errors. Default false — flipped by step validation. */
  showErrors?: boolean;
  /** A job created from an estimate locks or hides Branch. Default "editable". */
  branchMode?: BranchMode;
  /** A recall created from a job locks Source and Source ID. Default false. */
  isSourceInherited?: boolean;
  /** Mobile presentation (drawer lists, stacked rows). */
  mobile: boolean;
}

// The "Job properties" module of the "New job" form (Figma 17166-48347) — the
// heading over the shared fields.
export default function JobPropertiesModule({
  value,
  onChange,
  showErrors = false,
  branchMode,
  isSourceInherited,
  mobile,
}: JobPropertiesModuleProps) {
  return (
    <FormModule title="Job properties">
      <JobPropertiesFields
        value={value}
        onChange={onChange}
        showErrors={showErrors}
        branchMode={branchMode}
        isSourceInherited={isSourceInherited}
        mobile={mobile}
      />
    </FormModule>
  );
}
