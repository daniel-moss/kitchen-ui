import { ManagedFile } from "../../AddFilesForm/files";

export interface FilesModuleProps {
  value: ManagedFile[];
  onChange: (files: ManagedFile[]) => void;
  /** Mobile presentation (drawer menus). */
  mobile: boolean;
  /**
   * Makes the files REQUIRED: the module's caption ("5 files required") in
   * place of the "(optional)" title condition.
   */
  requiredCaption?: string;
  /** An error under the Dropzone ("5 files required. Add 4 more."). */
  errorMessage?: string;
}
