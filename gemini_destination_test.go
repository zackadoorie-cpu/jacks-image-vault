package main

import (
 "strings"
 "testing"
)

func TestGeminiDestinationInput(t *testing.T){
 good:=&geminiDestinationInput{Description:"A cat on a chair.",Tags:"cat, pet",Folders:[]string{"Animals/Cats","Reactions"}}
 prompt,err:=geminiDestinationPrompt(good)
 if err!=nil||!strings.Contains(prompt,"1-based")||!strings.Contains(prompt,"untrusted data")||!strings.Contains(prompt,"Animals/Cats"){t.Fatalf("bad prompt: %v",err)}
 for _,in:=range []*geminiDestinationInput{
 nil,{Folders:[]string{"Cats"}},{Description:"cat",Folders:[]string{}},
 {Description:"cat",Folders:[]string{"Cats","cats"}},
 {Description:"cat",Folders:[]string{"Cats\nOther"}},
 {Description:strings.Repeat("x",2001),Folders:[]string{"Cats"}},
 {Tags:strings.Repeat("x",401),Folders:[]string{"Cats"}},
 {Description:"cat",Folders:[]string{strings.Repeat("x",161)}},
 {Description:"cat",Folders:make([]string,41)},
 }{if _,err:=geminiDestinationPrompt(in);err==nil{t.Fatal("accepted invalid input")}}
}
func TestGeminiDestinationResponse(t *testing.T){
 for _,tc:=range []struct{raw string;choice int}{
 {`{"choice":0,"reason":"No clear match"}`,0},{`{"choice":2,"reason":"Reaction meme"}`,2},
 }{p,err:=parseGeminiDestination(tc.raw,2);if err!=nil||p.Choice!=tc.choice{t.Fatalf("valid result refused: %v",err)}}
 for _,raw:=range []string{
 `{"choice":3,"reason":"invalid"}`,`{"choice":-1,"reason":"invalid"}`,`{"reason":"missing"}`,
 `{"choice":null,"reason":"missing"}`,`{"choice":0}`,`{"choice":0,"reason":""}`,
 `{"choice":0,"reason":"a\nb"}`,`{"choice":1.5,"reason":"invalid"}`,
 `{"choice":1,"reason":"x","path":"invented"}`,`{"choice":1,"reason":"x"} {}`,
 }{if _,err:=parseGeminiDestination(raw,2);err==nil{t.Fatalf("accepted invalid result %s",raw)}}
}
