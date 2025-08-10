import { useState } from "react";
import SignUp from "./signUp";
import DisplayRecords from "./displayRecords";

export default function App(){
  const [authed, setAuthed] = useState(false);

  if(!authed){
    return <SignUp onSignedIn={()=> setAuthed(true)} />;
  }
  return <DisplayRecords csvUrl="/financial_data.csv" />;
};