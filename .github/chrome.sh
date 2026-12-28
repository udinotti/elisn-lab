#!/bin/sh
# 깃허브 리눅스에서 화면 검사가 쓸 크롬. 마우스가 안 꽂힌 기계라 크롬이 「마우스 없음」으로 알고 PC 화면을 폰처럼 그린다 → PC 처럼 마우스가 있다고 알려 준다(폰 흉내는 검사들이 따로 켠다)
exec google-chrome-stable --blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2 "$@"
